use std::collections::{BTreeMap, HashMap};
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Entry, EntryMeta, SetOptions, StoreError};

struct StoredEntry {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl StoredEntry {
    fn is_live(&self, now_ms: u64) -> bool {
        self.meta
            .expires_at_ms
            .is_none_or(|expires_at_ms| now_ms < expires_at_ms)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

pub struct KvStore<C: Clock> {
    clock: C,
    // Holds the topmost record for each key, including records that have expired.
    entries: BTreeMap<String, StoredEntry>,
    // Each layer saves the previous record for every key it changes.
    transactions: Vec<HashMap<String, Option<StoredEntry>>>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            entries: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;
        let now_ms = self.clock.now_ms();
        Ok(self
            .live_entry(key, now_ms)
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
            validate_version(&key, expected, actual)?;
        }

        let meta = EntryMeta {
            version: actual.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };
        let previous = self.entries.insert(
            key.clone(),
            StoredEntry {
                value,
                meta: meta.clone(),
            },
        );
        if let Some(transaction) = self.transactions.last_mut() {
            transaction.entry(key).or_insert(previous);
        }
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;
        let now_ms = self.clock.now_ms();
        if self.live_entry(key, now_ms).is_none() {
            return Ok(false);
        }
        self.remove_live_entry(key);
        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;
        let now_ms = self.clock.now_ms();
        let actual = self.live_entry(key, now_ms).map(|entry| entry.meta.version);
        validate_version(key, expected_version, actual)?;
        self.remove_live_entry(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }
        let now_ms = self.clock.now_ms();
        self.entries
            .range::<str, _>((Included(prefix), Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, entry)| entry.is_live(now_ms))
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, entry)| entry.to_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();
        self.entries
            .values()
            .filter(|entry| entry.is_live(now_ms))
            .count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();
        let entries = &mut self.entries;
        if let Some(transaction) = self.transactions.last_mut() {
            let before = transaction.len();
            transaction.retain(|key, previous| {
                let expired = entries.get(key).is_some_and(|entry| !entry.is_live(now_ms));
                if expired {
                    restore_entry(entries, key, previous.take());
                }
                !expired
            });
            return before - transaction.len();
        }

        let before = entries.len();
        entries.retain(|_, entry| entry.is_live(now_ms));
        before - entries.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(HashMap::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let transaction = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        if let Some(parent) = self.transactions.last_mut() {
            for (key, previous) in transaction {
                parent.entry(key).or_insert(previous);
            }
        }
        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        let transaction = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        for (key, previous) in transaction {
            restore_entry(&mut self.entries, &key, previous);
        }
        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }

    fn live_entry(&self, key: &str, now_ms: u64) -> Option<&StoredEntry> {
        self.entries.get(key).filter(|entry| entry.is_live(now_ms))
    }

    fn remove_live_entry(&mut self, key: &str) {
        let previous = self.entries.remove(key);
        if let Some(transaction) = self.transactions.last_mut() {
            transaction.entry(key.to_owned()).or_insert(previous);
        }
    }
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }
    Ok(())
}

fn validate_version(key: &str, expected: u64, actual: Option<u64>) -> Result<(), StoreError> {
    if actual != Some(expected) {
        return Err(StoreError::VersionMismatch {
            key: key.to_owned(),
            expected,
            actual,
        });
    }
    Ok(())
}

fn restore_entry(
    entries: &mut BTreeMap<String, StoredEntry>,
    key: &str,
    previous: Option<StoredEntry>,
) {
    match previous {
        Some(entry) => {
            entries.insert(key.to_owned(), entry);
        }
        None => {
            entries.remove(key);
        }
    }
}
