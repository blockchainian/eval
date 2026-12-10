use std::collections::BTreeMap;
use std::ops::Bound;

use crate::clock::{Clock, SystemClock};
use crate::error::KvError;
use crate::types::{Entry, PutOptions, WriteMeta};

#[derive(Debug, Clone)]
struct StoredEntry {
    value: Vec<u8>,
    version: u64,
    expires_at_ms: Option<u64>,
}

impl StoredEntry {
    fn is_expired(&self, now_ms: u64) -> bool {
        self.expires_at_ms.is_some_and(|exp| now_ms >= exp)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_string(),
            value: self.value.clone(),
            version: self.version,
            expires_at_ms: self.expires_at_ms,
        }
    }
}

#[derive(Debug, Clone)]
enum TxOp {
    Put(StoredEntry),
    Delete,
}

#[derive(Debug, Clone)]
pub struct KvStore<C: Clock = SystemClock> {
    clock: C,
    base: BTreeMap<String, StoredEntry>,
    transactions: Vec<BTreeMap<String, TxOp>>,
}

impl KvStore<SystemClock> {
    pub fn new() -> Self {
        Self::with_clock(SystemClock)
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
            clock,
            base: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn now_ms(&self) -> u64 {
        self.clock.now_ms()
    }

    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        if key.is_empty() {
            return Err(KvError::EmptyKey);
        }

        let now_ms = self.clock.now_ms();
        Ok(self
            .lookup_live(key, now_ms)
            .map(|entry| entry.to_entry(key)))
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now_ms = self.clock.now_ms();
        if self.transactions.is_empty() {
            let mut results = Vec::new();
            for (k, entry) in self
                .base
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            {
                if !k.starts_with(prefix) {
                    break;
                }
                if !entry.is_expired(now_ms) {
                    results.push(entry.to_entry(k));
                    if limit.is_some_and(|lim| results.len() >= lim) {
                        break;
                    }
                }
            }
            return results;
        }

        let mut merged: BTreeMap<&str, Option<&StoredEntry>> = BTreeMap::new();
        for (k, entry) in self
            .base
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
        {
            if !k.starts_with(prefix) {
                break;
            }
            merged.insert(k.as_str(), Some(entry));
        }
        for tx in &self.transactions {
            for (k, op) in tx.range::<str, _>((Bound::Included(prefix), Bound::Unbounded)) {
                if !k.starts_with(prefix) {
                    break;
                }
                match op {
                    TxOp::Put(entry) => {
                        merged.insert(k.as_str(), Some(entry));
                    }
                    TxOp::Delete => {
                        merged.insert(k.as_str(), None);
                    }
                }
            }
        }

        let mut results = Vec::new();
        for (k, maybe_entry) in merged {
            if let Some(entry) = maybe_entry {
                if !entry.is_expired(now_ms) {
                    results.push(entry.to_entry(k));
                    if limit.is_some_and(|lim| results.len() >= lim) {
                        break;
                    }
                }
            }
        }
        results
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();
        if self.transactions.is_empty() {
            return self
                .base
                .values()
                .filter(|entry| !entry.is_expired(now_ms))
                .count();
        }

        let mut merged: BTreeMap<&str, Option<&StoredEntry>> = self
            .base
            .iter()
            .map(|(k, entry)| (k.as_str(), Some(entry)))
            .collect();
        for tx in &self.transactions {
            for (k, op) in tx {
                match op {
                    TxOp::Put(entry) => {
                        merged.insert(k.as_str(), Some(entry));
                    }
                    TxOp::Delete => {
                        merged.insert(k.as_str(), None);
                    }
                }
            }
        }

        merged
            .into_values()
            .flatten()
            .filter(|entry| !entry.is_expired(now_ms))
            .count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn put(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
    ) -> Result<WriteMeta, KvError> {
        self.put_with_options(key, value, PutOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
        options: PutOptions,
    ) -> Result<WriteMeta, KvError> {
        let key = key.into();
        if key.is_empty() {
            return Err(KvError::EmptyKey);
        }

        let now_ms = self.clock.now_ms();
        let live_version = self.lookup_live(&key, now_ms).map(|entry| entry.version);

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

        let version = live_version.map_or(1, |v| v.saturating_add(1));
        let expires_at_ms = options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl));
        let stored = StoredEntry {
            value: value.into(),
            version,
            expires_at_ms,
        };

        if let Some(tx) = self.transactions.last_mut() {
            tx.insert(key, TxOp::Put(stored));
        } else {
            self.base.insert(key, stored);
        }

        Ok(WriteMeta {
            version,
            expires_at_ms,
        })
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        if key.is_empty() {
            return Err(KvError::EmptyKey);
        }

        let now_ms = self.clock.now_ms();
        if self.lookup_live(key, now_ms).is_none() {
            return Ok(false);
        }

        if let Some(tx) = self.transactions.last_mut() {
            tx.insert(key.to_string(), TxOp::Delete);
        } else {
            self.base.remove(key);
        }
        Ok(true)
    }

    pub fn delete_if_version(&mut self, key: &str, expected_version: u64) -> Result<bool, KvError> {
        if key.is_empty() {
            return Err(KvError::EmptyKey);
        }

        let now_ms = self.clock.now_ms();
        let live_version = self.lookup_live(key, now_ms).map(|entry| entry.version);
        if live_version != Some(expected_version) {
            return Err(KvError::VersionMismatch {
                key: key.to_string(),
                expected: expected_version,
                actual: live_version,
            });
        }

        if let Some(tx) = self.transactions.last_mut() {
            tx.insert(key.to_string(), TxOp::Delete);
        } else {
            self.base.remove(key);
        }
        Ok(true)
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();
        if let Some((innermost, outer_txs)) = self.transactions.split_last_mut() {
            let expired_keys: Vec<String> = innermost
                .iter()
                .filter_map(|(k, op)| match op {
                    TxOp::Put(entry) if entry.is_expired(now_ms) => Some(k.clone()),
                    _ => None,
                })
                .collect();

            let count = expired_keys.len();
            for key in expired_keys {
                if Self::has_outer_entry(&self.base, outer_txs, &key) {
                    innermost.insert(key, TxOp::Delete);
                } else {
                    innermost.remove(&key);
                }
            }
            count
        } else {
            let before = self.base.len();
            self.base.retain(|_, entry| !entry.is_expired(now_ms));
            before - self.base.len()
        }
    }

    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), KvError> {
        let tx = self
            .transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            for (key, op) in tx {
                parent.insert(key, op);
            }
        } else {
            for (key, op) in tx {
                match op {
                    TxOp::Put(entry) => {
                        self.base.insert(key, entry);
                    }
                    TxOp::Delete => {
                        self.base.remove(&key);
                    }
                }
            }
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), KvError> {
        self.transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;
        Ok(())
    }

    fn lookup_raw(&self, key: &str) -> Option<&StoredEntry> {
        for tx in self.transactions.iter().rev() {
            if let Some(op) = tx.get(key) {
                return match op {
                    TxOp::Put(entry) => Some(entry),
                    TxOp::Delete => None,
                };
            }
        }
        self.base.get(key)
    }

    fn lookup_live(&self, key: &str, now_ms: u64) -> Option<&StoredEntry> {
        self.lookup_raw(key)
            .filter(|entry| !entry.is_expired(now_ms))
    }

    fn has_outer_entry(
        base: &BTreeMap<String, StoredEntry>,
        outer_txs: &[BTreeMap<String, TxOp>],
        key: &str,
    ) -> bool {
        for tx in outer_txs.iter().rev() {
            if let Some(op) = tx.get(key) {
                return matches!(op, TxOp::Put(_));
            }
        }
        base.contains_key(key)
    }
}
