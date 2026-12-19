use std::collections::{BTreeMap, HashMap};
use std::ops::Bound;

use crate::clock::{Clock, SystemClock};
use crate::error::KvError;
use crate::types::{Entry, PutOptions, WriteResult};

#[derive(Debug, Clone)]
enum TxOp {
    Put(Entry),
    Delete,
}

#[derive(Debug)]
pub struct KvStore<C: Clock = SystemClock> {
    base: BTreeMap<String, Entry>,
    transactions: Vec<BTreeMap<String, TxOp>>,
    clock: C,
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
            base: BTreeMap::new(),
            transactions: Vec::new(),
            clock,
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();

        Ok(self.live_entry(key, now_ms).cloned())
    }

    pub fn put(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
    ) -> Result<WriteResult, KvError> {
        self.put_with_options(key, value, PutOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
        options: PutOptions,
    ) -> Result<WriteResult, KvError> {
        let key = key.into();
        validate_key(&key)?;

        let now_ms = self.clock.now_ms();
        let current_version = self.live_entry(&key, now_ms).map(|entry| entry.version);

        if options.only_if_absent && current_version.is_some() {
            return Err(KvError::KeyAlreadyExists { key });
        }

        if options.only_if_present && current_version.is_none() {
            return Err(KvError::KeyNotFound { key });
        }

        if let Some(expected) = options.expected_version {
            if current_version != Some(expected) {
                return Err(KvError::VersionMismatch {
                    key,
                    expected,
                    actual: current_version,
                });
            }
        }

        let version = current_version.map_or(1, |v| v + 1);
        let expires_at = options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl));

        let entry = Entry {
            key: key.clone(),
            value: value.into(),
            version,
            expires_at,
        };

        if let Some(tx) = self.transactions.last_mut() {
            tx.insert(key, TxOp::Put(entry));
        } else {
            self.base.insert(key, entry);
        }

        Ok(WriteResult {
            version,
            expires_at,
        })
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();

        if self.live_entry(key, now_ms).is_none() {
            return Ok(false);
        }

        self.apply_delete(key);

        Ok(true)
    }

    pub fn delete_if_version(&mut self, key: &str, expected_version: u64) -> Result<bool, KvError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let actual = self.live_entry(key, now_ms).map(|entry| entry.version);

        if actual != Some(expected_version) {
            return Err(KvError::VersionMismatch {
                key: key.to_owned(),
                expected: expected_version,
                actual,
            });
        }

        self.apply_delete(key);

        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            let iter = prefix_range(&self.base, prefix)
                .map(|(_, entry)| entry)
                .filter(|entry| !entry.is_expired(now_ms))
                .cloned();

            return collect_with_limit(iter, limit);
        }

        let mut effective: BTreeMap<&str, Option<&Entry>> = BTreeMap::new();

        for (key, entry) in prefix_range(&self.base, prefix) {
            effective.insert(key.as_str(), Some(entry));
        }

        for layer in &self.transactions {
            for (key, op) in prefix_range(layer, prefix) {
                match op {
                    TxOp::Put(entry) => {
                        effective.insert(key.as_str(), Some(entry));
                    }
                    TxOp::Delete => {
                        effective.insert(key.as_str(), None);
                    }
                }
            }
        }

        let iter = effective
            .into_values()
            .flatten()
            .filter(|entry| !entry.is_expired(now_ms))
            .cloned();

        collect_with_limit(iter, limit)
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

        self.effective_entries()
            .into_values()
            .flatten()
            .filter(|entry| !entry.is_expired(now_ms))
            .count()
    }

    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            return !self.base.values().any(|entry| !entry.is_expired(now_ms));
        }

        !self
            .effective_entries()
            .into_values()
            .flatten()
            .any(|entry| !entry.is_expired(now_ms))
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        let Some((innermost, outer_layers)) = self.transactions.split_last_mut() else {
            let before = self.base.len();
            self.base.retain(|_, entry| !entry.is_expired(now_ms));
            return before - self.base.len();
        };

        let expired_keys: Vec<String> = innermost
            .iter()
            .filter_map(|(key, op)| match op {
                TxOp::Put(entry) if entry.is_expired(now_ms) => Some(key.clone()),
                _ => None,
            })
            .collect();

        let removed = expired_keys.len();

        for key in expired_keys {
            if has_outer_entry(&self.base, outer_layers, &key) {
                innermost.insert(key, TxOp::Delete);
            } else {
                innermost.remove(&key);
            }
        }

        removed
    }

    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), KvError> {
        let inner = self
            .transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            for (key, op) in inner {
                parent.insert(key, op);
            }
        } else {
            for (key, op) in inner {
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

    fn live_entry(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        for layer in self.transactions.iter().rev() {
            if let Some(op) = layer.get(key) {
                return match op {
                    TxOp::Put(entry) if !entry.is_expired(now_ms) => Some(entry),
                    TxOp::Put(_) | TxOp::Delete => None,
                };
            }
        }

        self.base
            .get(key)
            .filter(|entry| !entry.is_expired(now_ms))
    }

    fn apply_delete(&mut self, key: &str) {
        if let Some(tx) = self.transactions.last_mut() {
            tx.insert(key.to_owned(), TxOp::Delete);
        } else {
            self.base.remove(key);
        }
    }

    fn effective_entries(&self) -> HashMap<&str, Option<&Entry>> {
        let mut effective = HashMap::with_capacity(self.base.len());

        for (key, entry) in &self.base {
            effective.insert(key.as_str(), Some(entry));
        }

        for layer in &self.transactions {
            for (key, op) in layer {
                match op {
                    TxOp::Put(entry) => {
                        effective.insert(key.as_str(), Some(entry));
                    }
                    TxOp::Delete => {
                        effective.insert(key.as_str(), None);
                    }
                }
            }
        }

        effective
    }
}

fn validate_key(key: &str) -> Result<(), KvError> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }

    Ok(())
}

fn prefix_range<'a, V>(
    map: &'a BTreeMap<String, V>,
    prefix: &'a str,
) -> impl Iterator<Item = (&'a String, &'a V)> + 'a {
    map.range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
        .take_while(move |(key, _)| key.starts_with(prefix))
}

fn collect_with_limit<T>(iter: impl Iterator<Item = T>, limit: Option<usize>) -> Vec<T> {
    match limit {
        Some(max) => iter.take(max).collect(),
        None => iter.collect(),
    }
}

fn has_outer_entry(
    base: &BTreeMap<String, Entry>,
    outer_layers: &[BTreeMap<String, TxOp>],
    key: &str,
) -> bool {
    for layer in outer_layers.iter().rev() {
        if let Some(op) = layer.get(key) {
            return matches!(op, TxOp::Put(_));
        }
    }

    base.contains_key(key)
}
