use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Entry, EntryMeta, SetOptions, StoreError};

struct Record {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl Record {
    fn is_live(&self, now: u64) -> bool {
        self.meta.expires_at_ms.is_none_or(|expiry| now < expiry)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

// None marks a deletion that hides any older value.
type Layer = BTreeMap<String, Option<Record>>;

pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, Record>,
    transactions: Vec<Layer>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            base: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    fn lookup(&self, key: &str, now: u64) -> Result<Option<&Record>, StoreError> {
        if key.is_empty() {
            return Err(StoreError::EmptyKey);
        }

        let record = self
            .transactions
            .iter()
            .rev()
            .find_map(|layer| layer.get(key))
            .map_or_else(|| self.base.get(key), Option::as_ref);
        Ok(record.filter(|record| record.is_live(now)))
    }

    fn apply(&mut self, key: String, change: Option<Record>) {
        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key, change);
        } else if let Some(record) = change {
            self.base.insert(key, record);
        } else {
            self.base.remove(&key);
        }
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        let record = self.lookup(key, self.clock.now_ms())?;
        Ok(record.map(|record| record.to_entry(key)))
    }

    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        let now = self.clock.now_ms();
        let current = self.lookup(&key, now)?.map(|record| record.meta.version);

        if options.only_if_absent && current.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && current.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected) = options.expected_version {
            check_version(&key, expected, current)?;
        }

        let meta = EntryMeta {
            version: current.unwrap_or(0) + 1,
            expires_at_ms: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        let record = Record {
            value,
            meta: meta.clone(),
        };
        self.apply(key, Some(record));
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        if self.lookup(key, self.clock.now_ms())?.is_none() {
            return Ok(false);
        }

        self.apply(key.to_owned(), None);
        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        let current = self.lookup(key, self.clock.now_ms())?;
        check_version(
            key,
            expected_version,
            current.map(|record| record.meta.version),
        )?;

        self.apply(key.to_owned(), None);
        Ok(true)
    }

    fn live_entries<'a>(
        &'a self,
        prefix: &'a str,
    ) -> impl Iterator<Item = (&'a String, &'a Record)> {
        let now = self.clock.now_ms();
        let bounds = (Included(prefix), Unbounded);
        let base = self
            .base
            .range::<str, _>(bounds)
            .take_while(move |(key, _)| key.starts_with(prefix));

        let mut changes = BTreeMap::new();
        for layer in &self.transactions {
            changes.extend(
                layer
                    .range::<str, _>(bounds)
                    .take_while(|(key, _)| key.starts_with(prefix)),
            );
        }

        merge_entries(base, changes).filter(move |(_, record)| record.is_live(now))
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.live_entries(prefix)
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| record.to_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.live_entries("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.live_entries("").next().is_none()
    }

    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        if let Some(layer) = self.transactions.last_mut() {
            let mut removed = 0;
            for change in layer.values_mut() {
                if change.as_ref().is_some_and(|record| !record.is_live(now)) {
                    // Purging must not reveal an overwritten parent value.
                    *change = None;
                    removed += 1;
                }
            }
            return removed;
        }

        let before = self.base.len();
        self.base.retain(|_, record| record.is_live(now));
        before - self.base.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(Layer::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let layer = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        for (key, change) in layer {
            self.apply(key, change);
        }
        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        self.transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }
}

// Merge in key order so a limited scan can stop early even on a large base.
fn merge_entries<'a>(
    base: impl Iterator<Item = (&'a String, &'a Record)>,
    changes: BTreeMap<&'a String, &'a Option<Record>>,
) -> impl Iterator<Item = (&'a String, &'a Record)> {
    let mut base = base.peekable();
    let mut changes = changes.into_iter().peekable();

    std::iter::from_fn(move || loop {
        let Some(&(key, change)) = changes.peek() else {
            return base.next();
        };
        if let Some(entry) = base.next_if(|(base_key, _)| *base_key < key) {
            return Some(entry);
        }

        base.next_if(|(base_key, _)| *base_key == key);
        changes.next();
        if let Some(record) = change {
            return Some((key, record));
        }
    })
}

fn check_version(key: &str, expected: u64, actual: Option<u64>) -> Result<(), StoreError> {
    if actual != Some(expected) {
        return Err(StoreError::VersionMismatch {
            key: key.to_owned(),
            expected,
            actual,
        });
    }
    Ok(())
}
