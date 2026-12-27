use std::collections::BTreeMap;
use std::ops::Bound;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

/// Transactional in-memory key-value store with per-key TTL and versioning.
pub struct KvStore<C: Clock> {
    clock: C,
    base_entries: BTreeMap<String, StoredEntry>,
    /// Outermost transaction first; `None` marks a deleted key.
    transaction_layers: Vec<BTreeMap<String, Option<StoredEntry>>>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            base_entries: BTreeMap::new(),
            transaction_layers: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        Ok(self
            .find_live_entry(key, now_ms)
            .map(|stored_entry| stored_entry.to_entry(key)))
    }

    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        validate_key(&key)?;

        // A single timestamp keeps the condition checks and the new expiry consistent.
        let now_ms = self.clock.now_ms();
        let live_version = self
            .find_live_entry(&key, now_ms)
            .map(|stored_entry| stored_entry.meta.version);

        if options.only_if_absent && live_version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && live_version.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected_version) = options.expected_version {
            check_version(&key, expected_version, live_version)?;
        }

        let meta = EntryMeta {
            version: live_version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };
        let stored_entry = StoredEntry {
            value,
            meta: meta.clone(),
        };
        match self.transaction_layers.last_mut() {
            Some(layer) => {
                layer.insert(key, Some(stored_entry));
            }
            None => {
                self.base_entries.insert(key, stored_entry);
            }
        }

        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        if self.find_live_entry(key, now_ms).is_none() {
            return Ok(false);
        }

        self.remove_entry(key);
        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self
            .find_live_entry(key, now_ms)
            .map(|stored_entry| stored_entry.meta.version);
        check_version(key, expected_version, live_version)?;

        self.remove_entry(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.clock.now_ms();
        self.live_entries(prefix, now_ms)
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, stored_entry)| stored_entry.to_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();
        self.live_entries("", now_ms).count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Purges the innermost transaction layer, or the base store outside a transaction.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();
        let Some(layer) = self.transaction_layers.last_mut() else {
            let entry_count = self.base_entries.len();
            self.base_entries
                .retain(|_, stored_entry| !stored_entry.is_expired(now_ms));
            return entry_count - self.base_entries.len();
        };

        // Leave a tombstone so that an older value in an outer layer cannot resurface.
        let mut purged_count = 0;
        for slot in layer.values_mut() {
            if slot.as_ref().is_some_and(|entry| entry.is_expired(now_ms)) {
                *slot = None;
                purged_count += 1;
            }
        }
        purged_count
    }

    pub fn begin(&mut self) {
        self.transaction_layers.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let committed_layer = self
            .transaction_layers
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        if let Some(parent_layer) = self.transaction_layers.last_mut() {
            parent_layer.extend(committed_layer);
            return Ok(());
        }

        for (key, slot) in committed_layer {
            match slot {
                Some(stored_entry) => {
                    self.base_entries.insert(key, stored_entry);
                }
                None => {
                    self.base_entries.remove(&key);
                }
            }
        }
        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        self.transaction_layers
            .pop()
            .map(drop)
            .ok_or(StoreError::NoActiveTransaction)
    }

    pub fn tx_depth(&self) -> usize {
        self.transaction_layers.len()
    }

    fn remove_entry(&mut self, key: &str) {
        match self.transaction_layers.last_mut() {
            Some(layer) => {
                layer.insert(key.to_owned(), None);
            }
            None => {
                self.base_entries.remove(key);
            }
        }
    }

    /// Resolves a key from the innermost transaction layer outward to the base store.
    fn find_live_entry(&self, key: &str, now_ms: u64) -> Option<&StoredEntry> {
        let layer_slot = self
            .transaction_layers
            .iter()
            .rev()
            .find_map(|layer| layer.get(key));
        let stored_entry = match layer_slot {
            Some(slot) => slot.as_ref(),
            None => self.base_entries.get(key),
        };
        stored_entry.filter(|entry| !entry.is_expired(now_ms))
    }

    /// Lazily yields live entries under `prefix` in key order, so a limited scan stops early.
    fn live_entries<'a>(
        &'a self,
        prefix: &'a str,
        now_ms: u64,
    ) -> impl Iterator<Item = (&'a str, &'a StoredEntry)> {
        let first_key = self.find_next_key(Bound::Included(prefix));
        std::iter::successors(first_key, |key| self.find_next_key(Bound::Excluded(key)))
            .take_while(move |key| key.starts_with(prefix))
            .filter_map(move |key| Some((key, self.find_live_entry(key, now_ms)?)))
    }

    /// Returns the smallest key past `lower_bound` across the base store and all layers.
    fn find_next_key(&self, lower_bound: Bound<&str>) -> Option<&str> {
        let key_range = (lower_bound, Bound::Unbounded);
        let base_key = self.base_entries.range::<str, _>(key_range).next();
        let layer_keys = self
            .transaction_layers
            .iter()
            .filter_map(|layer| layer.range::<str, _>(key_range).next())
            .map(|(key, _)| key);

        base_key
            .map(|(key, _)| key)
            .into_iter()
            .chain(layer_keys)
            .min()
            .map(String::as_str)
    }
}

struct StoredEntry {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl StoredEntry {
    fn is_expired(&self, now_ms: u64) -> bool {
        self.meta
            .expires_at_ms
            .is_some_and(|expires_at_ms| now_ms >= expires_at_ms)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }
    Ok(())
}

fn check_version(
    key: &str,
    expected_version: u64,
    live_version: Option<u64>,
) -> Result<(), StoreError> {
    if live_version != Some(expected_version) {
        return Err(StoreError::VersionMismatch {
            key: key.to_owned(),
            expected: expected_version,
            actual: live_version,
        });
    }
    Ok(())
}
