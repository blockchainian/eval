use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Entry, EntryMeta, SetOptions, StoreError};

struct StoredEntry {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl StoredEntry {
    fn is_live(&self, now: u64) -> bool {
        self.meta.expires_at_ms.is_none_or(|expires| now < expires)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

// A present key with no entry represents a deletion in this layer.
type Transaction = BTreeMap<String, Option<StoredEntry>>;

pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, StoredEntry>,
    transactions: Vec<Transaction>,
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
        Ok(self
            .find_live(key, self.clock.now_ms())
            .map(|entry| entry.to_entry(key)))
    }

    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        validate_key(&key)?;

        let now = self.clock.now_ms();
        let current = self.find_live(&key, now).map(|entry| entry.meta.version);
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
            version: current.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        let entry = StoredEntry {
            value,
            meta: meta.clone(),
        };
        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key, Some(entry));
        } else {
            self.base.insert(key, entry);
        }
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;
        if self.find_live(key, self.clock.now_ms()).is_none() {
            return Ok(false);
        }

        self.remove(key);
        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;
        let current = self
            .find_live(key, self.clock.now_ms())
            .map(|entry| entry.meta.version);
        check_version(key, expected_version, current)?;

        self.remove(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        self.collect_live(prefix)
            .into_iter()
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, entry)| entry.to_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.collect_live("").len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        if let Some(layer) = self.transactions.last_mut() {
            let before = layer.len();
            layer.retain(|_, change| change.as_ref().is_none_or(|entry| entry.is_live(now)));
            before - layer.len()
        } else {
            let before = self.base.len();
            self.base.retain(|_, entry| entry.is_live(now));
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

        if let Some(parent) = self.transactions.last_mut() {
            parent.extend(layer);
        } else {
            for (key, change) in layer {
                if let Some(entry) = change {
                    self.base.insert(key, entry);
                } else {
                    self.base.remove(&key);
                }
            }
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

    fn find_live(&self, key: &str, now: u64) -> Option<&StoredEntry> {
        for layer in self.transactions.iter().rev() {
            if let Some(change) = layer.get(key) {
                return change.as_ref().filter(|entry| entry.is_live(now));
            }
        }
        self.base.get(key).filter(|entry| entry.is_live(now))
    }

    fn remove(&mut self, key: &str) {
        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key.to_owned(), None);
        } else {
            self.base.remove(key);
        }
    }

    fn collect_live(&self, prefix: &str) -> BTreeMap<&str, &StoredEntry> {
        let now = self.clock.now_ms();
        let range = (Included(prefix), Unbounded);
        let mut live: BTreeMap<_, _> = self
            .base
            .range::<str, _>(range)
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, entry)| entry.is_live(now))
            .map(|(key, entry)| (key.as_str(), entry))
            .collect();

        for layer in &self.transactions {
            for (key, change) in layer
                .range::<str, _>(range)
                .take_while(|(key, _)| key.starts_with(prefix))
            {
                if let Some(entry) = change.as_ref().filter(|entry| entry.is_live(now)) {
                    live.insert(key.as_str(), entry);
                } else {
                    // Expired writes and deletions both shadow older entries.
                    live.remove(key.as_str());
                }
            }
        }
        live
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
