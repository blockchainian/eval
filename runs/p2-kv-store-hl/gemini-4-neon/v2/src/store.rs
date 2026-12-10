use std::collections::{BTreeMap, HashMap};
use std::ops::Bound;

use crate::clock::{Clock, SystemClock};
use crate::error::KvError;
use crate::types::{Entry, WriteMetadata, WriteOptions};

#[derive(Debug, Clone)]
enum TxChange {
    Put(Entry),
    Delete,
}

/// Transactional in-memory key-value store with TTL, versioning, and ordered prefix scans.
#[derive(Debug)]
pub struct KvStore<C = SystemClock> {
    base: BTreeMap<String, Entry>,
    tx_stack: Vec<BTreeMap<String, TxChange>>,
    clock: C,
}

impl KvStore<SystemClock> {
    pub fn new() -> Self {
        Self::with_clock(SystemClock::new())
    }
}

impl Default for KvStore<SystemClock> {
    fn default() -> Self {
        Self::new()
    }
}

impl<C: Clock> KvStore<C> {
    pub fn with_clock(clock: C) -> Self {
        Self {
            base: BTreeMap::new(),
            tx_stack: Vec::new(),
            clock,
        }
    }

    pub fn get_clock(&self) -> &C {
        &self.clock
    }

    pub fn read_time_ms(&self) -> u64 {
        self.clock.read_ms()
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        if key.is_empty() {
            return Err(KvError::EmptyKey);
        }

        let now_ms = self.clock.read_ms();

        Ok(self.find_live_entry(key, now_ms).cloned())
    }

    pub fn put(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
    ) -> Result<WriteMetadata, KvError> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, KvError> {
        let key = key.into();
        if key.is_empty() {
            return Err(KvError::EmptyKey);
        }

        let now_ms = self.clock.read_ms();
        let live_version = self.find_live_entry(&key, now_ms).map(|entry| entry.version);

        if options.only_if_absent && live_version.is_some() {
            return Err(KvError::KeyAlreadyExists { key });
        }

        if options.only_if_present && live_version.is_none() {
            return Err(KvError::KeyNotFound { key });
        }

        if let Some(expected) = options.expected_version {
            if live_version != Some(expected) {
                return Err(KvError::VersionMismatch {
                    key,
                    expected,
                    actual: live_version,
                });
            }
        }

        let version = match live_version {
            Some(current_version) => current_version + 1,
            None => 1,
        };
        let expires_at_ms = options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms));
        let entry = Entry {
            key: key.clone(),
            value: value.into(),
            version,
            expires_at_ms,
        };

        if let Some(active_tx) = self.tx_stack.last_mut() {
            active_tx.insert(key, TxChange::Put(entry));
        } else {
            self.base.insert(key, entry);
        }

        Ok(WriteMetadata {
            version,
            expires_at_ms,
        })
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        if key.is_empty() {
            return Err(KvError::EmptyKey);
        }

        let now_ms = self.clock.read_ms();
        if self.find_live_entry(key, now_ms).is_none() {
            return Ok(false);
        }

        if let Some(active_tx) = self.tx_stack.last_mut() {
            active_tx.insert(key.to_string(), TxChange::Delete);
        } else {
            self.base.remove(key);
        }

        Ok(true)
    }

    pub fn delete_if_version(&mut self, key: &str, expected_version: u64) -> Result<bool, KvError> {
        if key.is_empty() {
            return Err(KvError::EmptyKey);
        }

        let now_ms = self.clock.read_ms();
        let actual_version = self.find_live_entry(key, now_ms).map(|entry| entry.version);

        if actual_version != Some(expected_version) {
            return Err(KvError::VersionMismatch {
                key: key.to_string(),
                expected: expected_version,
                actual: actual_version,
            });
        }

        if let Some(active_tx) = self.tx_stack.last_mut() {
            active_tx.insert(key.to_string(), TxChange::Delete);
        } else {
            self.base.remove(key);
        }

        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now_ms = self.clock.read_ms();
        let range = (Bound::Included(prefix), Bound::Unbounded);

        if self.tx_stack.is_empty() {
            let mut results = Vec::new();

            for (key, entry) in self.base.range::<str, _>(range) {
                if !key.starts_with(prefix) {
                    break;
                }

                if entry.is_expired_at(now_ms) {
                    continue;
                }

                results.push(entry.clone());

                if let Some(max_items) = limit {
                    if results.len() >= max_items {
                        break;
                    }
                }
            }

            return results;
        }

        let mut merged: BTreeMap<&str, Option<&Entry>> = BTreeMap::new();

        for (key, entry) in self.base.range::<str, _>(range) {
            if !key.starts_with(prefix) {
                break;
            }

            merged.insert(key.as_str(), Some(entry));
        }

        for layer in &self.tx_stack {
            for (key, change) in layer.range::<str, _>(range) {
                if !key.starts_with(prefix) {
                    break;
                }

                match change {
                    TxChange::Put(entry) => {
                        merged.insert(key.as_str(), Some(entry));
                    }
                    TxChange::Delete => {
                        merged.insert(key.as_str(), None);
                    }
                }
            }
        }

        let mut results = Vec::new();

        for (_, maybe_entry) in merged {
            if let Some(entry) = maybe_entry {
                if entry.is_expired_at(now_ms) {
                    continue;
                }

                results.push(entry.clone());

                if let Some(max_items) = limit {
                    if results.len() >= max_items {
                        break;
                    }
                }
            }
        }

        results
    }

    pub fn count_live(&self) -> usize {
        let now_ms = self.clock.read_ms();

        if self.tx_stack.is_empty() {
            return self
                .base
                .values()
                .filter(|entry| !entry.is_expired_at(now_ms))
                .count();
        }

        let mut visible: HashMap<&str, Option<&Entry>> = HashMap::with_capacity(self.base.len());

        for (key, entry) in &self.base {
            visible.insert(key.as_str(), Some(entry));
        }

        for layer in &self.tx_stack {
            for (key, change) in layer {
                match change {
                    TxChange::Put(entry) => {
                        visible.insert(key.as_str(), Some(entry));
                    }
                    TxChange::Delete => {
                        visible.insert(key.as_str(), None);
                    }
                }
            }
        }

        visible
            .into_values()
            .filter(|maybe_entry| {
                match maybe_entry {
                    Some(entry) => !entry.is_expired_at(now_ms),
                    None => false,
                }
            })
            .count()
    }

    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.read_ms();

        if self.tx_stack.is_empty() {
            return !self
                .base
                .values()
                .any(|entry| !entry.is_expired_at(now_ms));
        }

        self.count_live() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.read_ms();

        if self.tx_stack.is_empty() {
            let before = self.base.len();
            self.base.retain(|_, entry| !entry.is_expired_at(now_ms));
            return before - self.base.len();
        }

        let split_index = self.tx_stack.len() - 1;
        let (outer_layers, active_slice) = self.tx_stack.split_at_mut(split_index);
        let active_tx = &mut active_slice[0];

        let mut expired_keys = Vec::new();

        for (key, change) in active_tx.iter() {
            if let TxChange::Put(entry) = change {
                if entry.is_expired_at(now_ms) {
                    expired_keys.push(key.clone());
                }
            }
        }

        let removed = expired_keys.len();

        for key in expired_keys {
            let mut shadowed_outer = false;
            let mut resolved_in_outer_tx = false;

            for layer in outer_layers.iter().rev() {
                if let Some(change) = layer.get(&key) {
                    shadowed_outer = matches!(change, TxChange::Put(_));
                    resolved_in_outer_tx = true;
                    break;
                }
            }

            if !resolved_in_outer_tx {
                shadowed_outer = self.base.contains_key(&key);
            }

            if shadowed_outer {
                active_tx.insert(key, TxChange::Delete);
            } else {
                active_tx.remove(&key);
            }
        }

        removed
    }

    pub fn begin_tx(&mut self) {
        self.tx_stack.push(BTreeMap::new());
    }

    pub fn get_tx_depth(&self) -> usize {
        self.tx_stack.len()
    }

    pub fn commit_tx(&mut self) -> Result<(), KvError> {
        let committed = match self.tx_stack.pop() {
            Some(layer) => layer,
            None => {
                return Err(KvError::NoActiveTransaction);
            }
        };

        if let Some(parent_tx) = self.tx_stack.last_mut() {
            for (key, change) in committed {
                parent_tx.insert(key, change);
            }
        } else {
            for (key, change) in committed {
                match change {
                    TxChange::Put(entry) => {
                        self.base.insert(key, entry);
                    }
                    TxChange::Delete => {
                        self.base.remove(&key);
                    }
                }
            }
        }

        Ok(())
    }

    pub fn rollback_tx(&mut self) -> Result<(), KvError> {
        if self.tx_stack.pop().is_none() {
            return Err(KvError::NoActiveTransaction);
        }

        Ok(())
    }

    fn find_live_entry(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        for layer in self.tx_stack.iter().rev() {
            if let Some(change) = layer.get(key) {
                return match change {
                    TxChange::Put(entry) => {
                        if entry.is_expired_at(now_ms) {
                            None
                        } else {
                            Some(entry)
                        }
                    }
                    TxChange::Delete => None,
                };
            }
        }

        match self.base.get(key) {
            Some(entry) => {
                if entry.is_expired_at(now_ms) {
                    None
                } else {
                    Some(entry)
                }
            }
            None => None,
        }
    }
}
