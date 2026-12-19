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

// A missing map key inherits the outer value. An explicit None hides it.
type Layer = BTreeMap<String, Option<Record>>;

pub struct KvStore<C: Clock> {
    clock: C,
    base: Layer,
    transactions: Vec<Layer>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            base: Layer::new(),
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

        // Resolve the shadowing write before checking its expiration.
        Ok(self
            .transactions
            .iter()
            .rev()
            .chain([&self.base])
            .find_map(|layer| layer.get(key))
            .and_then(Option::as_ref)
            .filter(|record| record.is_live(now)))
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        Ok(self
            .lookup(key, self.clock.now_ms())?
            .map(|record| record.to_entry(key)))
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
        self.write(key, Some(record));
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        self.remove(key, None)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        self.remove(key, Some(expected_version))
    }

    fn remove(&mut self, key: &str, expected: Option<u64>) -> Result<bool, StoreError> {
        let current = self.lookup(key, self.clock.now_ms())?;
        if let Some(version) = expected {
            check_version(key, version, current.map(|record| record.meta.version))?;
        }

        if current.is_none() {
            return Ok(false);
        }
        self.write(key.to_owned(), None);
        Ok(true)
    }

    fn write(&mut self, key: String, record: Option<Record>) {
        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key, record);
        } else if record.is_some() {
            self.base.insert(key, record);
        } else {
            self.base.remove(&key);
        }
    }

    fn live_records<'a>(&'a self, prefix: &'a str) -> impl Iterator<Item = (&'a str, &'a Record)> {
        let now = self.clock.now_ms();
        let matches = move |layer: &'a Layer| {
            layer
                .range::<str, _>((Included(prefix), Unbounded))
                .take_while(move |(key, _)| key.starts_with(prefix))
                .map(|(key, record)| (key.as_str(), record.as_ref()))
        };

        let base = matches(&self.base);
        let visible: Box<dyn Iterator<Item = _> + 'a> = if self.transactions.is_empty() {
            Box::new(base)
        } else {
            // Merge references only. Later layers replace earlier values, including deletes.
            let mut merged: BTreeMap<_, _> = base.collect();
            for layer in &self.transactions {
                merged.extend(matches(layer));
            }
            Box::new(merged.into_iter())
        };

        visible.filter_map(move |(key, record)| record.filter(|r| r.is_live(now)).map(|r| (key, r)))
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        self.live_records(prefix)
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| record.to_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.live_records("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        let layer = self.transactions.last_mut().unwrap_or(&mut self.base);
        let before = layer.len();
        layer.retain(|_, record| record.as_ref().is_none_or(|r| r.is_live(now)));
        before - layer.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(Layer::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let changes = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        for (key, record) in changes {
            self.write(key, record);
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
