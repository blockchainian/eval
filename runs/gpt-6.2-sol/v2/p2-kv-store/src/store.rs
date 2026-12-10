use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Entry, EntryMeta, SetOptions, StoreError};

pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, Entry>,
    // A stored None is a delete and shadows entries in lower layers.
    transactions: Vec<BTreeMap<String, Option<Entry>>>,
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

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;

        Ok(self.live_entry(key, self.clock.now_ms()).cloned())
    }

    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        validate_key(&key)?;

        let now_ms = self.clock.now_ms();
        let actual = self
            .live_entry(&key, now_ms)
            .map(|entry| entry.meta.version);

        if options.only_if_absent && actual.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && actual.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected) = options.expected_version {
            check_version(&key, expected, actual)?;
        }

        let meta = EntryMeta {
            version: actual.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl)),
        };
        let entry = Entry {
            key: key.clone(),
            value,
            meta: meta.clone(),
        };

        self.apply_change(key, Some(entry));
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;
        if self.live_entry(key, self.clock.now_ms()).is_none() {
            return Ok(false);
        }

        self.apply_change(key.to_owned(), None);
        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;

        let actual = self
            .live_entry(key, self.clock.now_ms())
            .map(|entry| entry.meta.version);
        check_version(key, expected_version, actual)?;

        self.apply_change(key.to_owned(), None);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let limit = limit.unwrap_or(usize::MAX);
        if limit == 0 {
            return Vec::new();
        }

        self.live_entries(prefix).take(limit).cloned().collect()
    }

    pub fn len(&self) -> usize {
        self.live_entries("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if let Some(layer) = self.transactions.last_mut() {
            let before = layer.len();
            layer.retain(|_, entry| match entry {
                Some(entry) => is_live(entry, now_ms),
                None => true,
            });
            before - layer.len()
        } else {
            let before = self.base.len();
            self.base.retain(|_, entry| is_live(entry, now_ms));
            before - self.base.len()
        }
    }

    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let layer = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        for (key, entry) in layer {
            self.apply_change(key, entry);
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        self.transactions
            .pop()
            .map(|_| ())
            .ok_or(StoreError::NoActiveTransaction)
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }

    fn apply_change(&mut self, key: String, entry: Option<Entry>) {
        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key, entry);
        } else if let Some(entry) = entry {
            self.base.insert(key, entry);
        } else {
            self.base.remove(&key);
        }
    }

    fn live_entry(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        for layer in self.transactions.iter().rev() {
            if let Some(entry) = layer.get(key) {
                return entry.as_ref().filter(|entry| is_live(entry, now_ms));
            }
        }

        self.base.get(key).filter(|entry| is_live(entry, now_ms))
    }

    fn live_entries<'a>(&'a self, prefix: &'a str) -> impl Iterator<Item = &'a Entry> + 'a {
        let now_ms = self.clock.now_ms();
        let bounds = (Included(prefix), Unbounded);
        let base = self
            .base
            .range::<str, _>(bounds)
            .take_while(move |(key, _)| key.starts_with(prefix));

        let mut visible = BTreeMap::new();
        let base = if self.transactions.is_empty() {
            Some(base)
        } else {
            visible.extend(base.map(|(key, entry)| (key.as_str(), entry)));

            for layer in &self.transactions {
                let changes = layer
                    .range::<str, _>(bounds)
                    .take_while(|(key, _)| key.starts_with(prefix));

                for (key, entry) in changes {
                    if let Some(entry) = entry {
                        visible.insert(key.as_str(), entry);
                    } else {
                        visible.remove(key.as_str());
                    }
                }
            }

            None
        };

        base.into_iter()
            .flatten()
            .map(|(_, entry)| entry)
            .chain(visible.into_values())
            .filter(move |entry| is_live(entry, now_ms))
    }
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }

    Ok(())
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

fn is_live(entry: &Entry, now_ms: u64) -> bool {
    match entry.meta.expires_at_ms {
        Some(expires_at_ms) => now_ms < expires_at_ms,
        None => true,
    }
}
