use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Entry, EntryMeta, SetOptions, StoreError};

struct Record {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl Record {
    fn expired(&self, now: u64) -> bool {
        self.meta.expires_at_ms.is_some_and(|end| now >= end)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

// None masks an older record until this transaction commits or rolls back.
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

        // Resolve the layer first. An expired overwrite still shadows its parent.
        let record = self
            .transactions
            .iter()
            .rev()
            .find_map(|layer| layer.get(key))
            .or_else(|| self.base.get(key))
            .and_then(Option::as_ref);

        Ok(record.filter(|record| !record.expired(now)))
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
        let previous = self.lookup(&key, now)?.map(|record| record.meta.version);

        if options.only_if_absent && previous.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && previous.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected) = options.expected_version {
            check_version(&key, expected, previous)?;
        }

        let meta = EntryMeta {
            version: previous.unwrap_or(0) + 1,
            expires_at_ms: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        self.apply(
            key,
            Some(Record {
                value,
                meta: meta.clone(),
            }),
        );

        Ok(meta)
    }

    fn apply(&mut self, key: String, change: Option<Record>) {
        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key, change);
        } else if change.is_some() {
            self.base.insert(key, change);
        } else {
            self.base.remove(&key);
        }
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
        let current = self
            .lookup(key, self.clock.now_ms())?
            .map(|record| record.meta.version);

        if let Some(version) = expected {
            check_version(key, version, current)?;
        }
        if current.is_none() {
            return Ok(false);
        }

        self.apply(key.to_owned(), None);
        Ok(true)
    }

    fn live_records<'a>(
        &'a self,
        prefix: &'a str,
    ) -> impl Iterator<Item = (&'a String, &'a Record)> {
        let now = self.clock.now_ms();
        let matching = move |layer: &'a Layer| {
            layer
                .range::<str, _>((Included(prefix), Unbounded))
                .take_while(move |(key, _)| key.starts_with(prefix))
        };

        // Keep only the newest change per key. Stream the base range so a
        // limited scan can stop without copying the rest of the store.
        let mut changes = BTreeMap::new();
        for layer in &self.transactions {
            changes.extend(matching(layer));
        }

        let mut base = matching(&self.base).peekable();
        let mut overlay = changes.into_iter().peekable();

        std::iter::from_fn(move || match (base.peek(), overlay.peek()) {
            (Some((a, _)), Some((b, _))) if a == b => {
                base.next();
                overlay.next()
            }
            (Some((a, _)), Some((b, _))) if a < b => base.next(),
            (_, Some(_)) => overlay.next(),
            (_, None) => base.next(),
        })
        .filter_map(move |(key, change)| {
            let record = change.as_ref()?;
            (!record.expired(now)).then_some((key, record))
        })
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
        self.live_records("").next().is_none()
    }

    /// Removes expired records only from the current layer. Removing an
    /// overwrite here can expose a live record in the parent layer.
    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        let layer = self.transactions.last_mut().unwrap_or(&mut self.base);
        let before = layer.len();

        layer.retain(|_, change| !change.as_ref().is_some_and(|record| record.expired(now)));
        before - layer.len()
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
