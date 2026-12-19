use std::collections::BTreeMap;
use std::ops::Bound;

use crate::clock::{Clock, SystemClock};
use crate::entry::{Entry, WriteOptions, WriteResult};
use crate::error::KvError;

#[derive(Debug, Clone)]
enum Mutation {
    Put(Entry),
    Delete,
}

/// Transactional in-memory key-value store with per-key TTL, versioning,
/// ordered prefix scans, and arbitrarily nested transactions.
#[derive(Debug)]
pub struct KvStore<C = SystemClock> {
    base: BTreeMap<String, Entry>,
    transactions: Vec<BTreeMap<String, Mutation>>,
    clock: C,
}

impl KvStore<SystemClock> {
    /// Creates a new empty store using `SystemClock`.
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
    /// Creates a new empty store with the given clock.
    pub fn with_clock(clock: C) -> Self {
        Self {
            base: BTreeMap::new(),
            transactions: Vec::new(),
            clock,
        }
    }

    /// Returns a shared reference to the store's clock.
    pub fn clock(&self) -> &C {
        &self.clock
    }

    /// Returns the current timestamp in milliseconds from the store's clock.
    pub fn now_ms(&self) -> u64 {
        self.clock.now_ms()
    }

    /// Reads the live entry for `key`, or `Ok(None)` if absent or expired.
    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        Ok(self.resolve_live_entry(key, now_ms).cloned())
    }

    /// Writes `value` at `key` unconditionally with no TTL.
    pub fn put(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
    ) -> Result<WriteResult, KvError> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    /// Writes `value` at `key` with optional TTL and preconditions.
    pub fn put_with_options(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteResult, KvError> {
        let key = key.into();
        validate_key(&key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self.resolve_live_entry(&key, now_ms).map(|e| e.version);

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

        let version = live_version.map_or(1, |v| v + 1);
        let expires_at_ms = options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl));

        let entry = Entry {
            key: key.clone(),
            value: value.into(),
            version,
            expires_at_ms,
        };

        if let Some(tx) = self.transactions.last_mut() {
            tx.insert(key, Mutation::Put(entry));
        } else {
            self.base.insert(key, entry);
        }

        Ok(WriteResult {
            version,
            expires_at_ms,
        })
    }

    /// Unconditionally deletes `key`, returning `true` if a live entry existed.
    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        if self.resolve_live_entry(key, now_ms).is_none() {
            return Ok(false);
        }

        self.apply_delete(key);
        Ok(true)
    }

    /// Deletes `key` only if a live entry exists with `expected_version`.
    pub fn delete_if_version(&mut self, key: &str, expected_version: u64) -> Result<bool, KvError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let actual = self.resolve_live_entry(key, now_ms).map(|e| e.version);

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

    /// Returns all currently live entries whose keys start with `prefix`,
    /// ordered lexicographically by key and optionally capped to `limit`.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            let iter = self
                .base
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
                .take_while(|(k, _)| k.starts_with(prefix))
                .filter(|(_, entry)| !entry.is_expired(now_ms))
                .map(|(_, entry)| entry.clone());

            return match limit {
                Some(max) => iter.take(max).collect(),
                None => iter.collect(),
            };
        }

        let mut merged: BTreeMap<&str, Option<&Entry>> = BTreeMap::new();

        for (k, entry) in self
            .base
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            .take_while(|(k, _)| k.starts_with(prefix))
        {
            merged.insert(k.as_str(), Some(entry));
        }

        for tx in &self.transactions {
            for (k, mutation) in tx
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
                .take_while(|(k, _)| k.starts_with(prefix))
            {
                match mutation {
                    Mutation::Put(entry) => {
                        merged.insert(k.as_str(), Some(entry));
                    }
                    Mutation::Delete => {
                        merged.insert(k.as_str(), None);
                    }
                }
            }
        }

        let iter = merged
            .into_values()
            .flatten()
            .filter(|entry| !entry.is_expired(now_ms))
            .cloned();

        match limit {
            Some(max) => iter.take(max).collect(),
            None => iter.collect(),
        }
    }

    /// Returns the number of currently visible live keys.
    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            return self
                .base
                .values()
                .filter(|entry| !entry.is_expired(now_ms))
                .count();
        }

        self.collect_visible_view()
            .into_values()
            .flatten()
            .filter(|entry| !entry.is_expired(now_ms))
            .count()
    }

    /// Returns `true` if there are no currently visible live keys.
    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            return !self.base.values().any(|entry| !entry.is_expired(now_ms));
        }

        !self
            .collect_visible_view()
            .into_values()
            .flatten()
            .any(|entry| !entry.is_expired(now_ms))
    }

    /// Removes expired entries at the current scope (the base store when
    /// outside any transaction, or the active innermost transaction when
    /// inside one) and returns the number of removed entries, without exposing
    /// previously shadowed entries from outer scopes.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            let before = self.base.len();
            self.base.retain(|_, entry| !entry.is_expired(now_ms));
            return before - self.base.len();
        }

        let expired_keys: Vec<String> = self
            .transactions
            .last()
            .expect("transactions is non-empty")
            .iter()
            .filter_map(|(k, mutation)| match mutation {
                Mutation::Put(entry) if entry.is_expired(now_ms) => Some(k.clone()),
                _ => None,
            })
            .collect();

        let removed = expired_keys.len();

        for key in expired_keys {
            if self.has_outer_entry(&key) {
                if let Some(tx) = self.transactions.last_mut() {
                    tx.insert(key, Mutation::Delete);
                }
            } else if let Some(tx) = self.transactions.last_mut() {
                tx.remove(&key);
            }
        }

        removed
    }

    /// Begins a new transaction, nesting inside any active transaction.
    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    /// Returns the current transaction nesting depth (`0` when no transaction is active).
    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    /// Commits the innermost active transaction into its parent transaction or
    /// the base store.
    pub fn commit(&mut self) -> Result<(), KvError> {
        let committed = self
            .transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            for (key, mutation) in committed {
                parent.insert(key, mutation);
            }
        } else {
            for (key, mutation) in committed {
                match mutation {
                    Mutation::Put(entry) => {
                        self.base.insert(key, entry);
                    }
                    Mutation::Delete => {
                        self.base.remove(&key);
                    }
                }
            }
        }

        Ok(())
    }

    /// Rolls back the innermost active transaction, discarding its changes.
    pub fn rollback(&mut self) -> Result<(), KvError> {
        self.transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        Ok(())
    }

    fn resolve_live_entry(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        for tx in self.transactions.iter().rev() {
            if let Some(mutation) = tx.get(key) {
                return match mutation {
                    Mutation::Put(entry) if !entry.is_expired(now_ms) => Some(entry),
                    _ => None,
                };
            }
        }

        self.base.get(key).filter(|entry| !entry.is_expired(now_ms))
    }

    fn has_outer_entry(&self, key: &str) -> bool {
        let outer_len = self.transactions.len().saturating_sub(1);

        for tx in self.transactions[..outer_len].iter().rev() {
            if let Some(mutation) = tx.get(key) {
                return matches!(mutation, Mutation::Put(_));
            }
        }

        self.base.contains_key(key)
    }

    fn apply_delete(&mut self, key: &str) {
        if self.transactions.is_empty() {
            self.base.remove(key);
            return;
        }

        if self.has_outer_entry(key) {
            if let Some(tx) = self.transactions.last_mut() {
                tx.insert(key.to_owned(), Mutation::Delete);
            }
        } else if let Some(tx) = self.transactions.last_mut() {
            tx.remove(key);
        }
    }

    fn collect_visible_view(&self) -> BTreeMap<&str, Option<&Entry>> {
        let mut merged: BTreeMap<&str, Option<&Entry>> = BTreeMap::new();

        for (k, entry) in &self.base {
            merged.insert(k.as_str(), Some(entry));
        }

        for tx in &self.transactions {
            for (k, mutation) in tx {
                match mutation {
                    Mutation::Put(entry) => {
                        merged.insert(k.as_str(), Some(entry));
                    }
                    Mutation::Delete => {
                        merged.insert(k.as_str(), None);
                    }
                }
            }
        }

        merged
    }
}

fn validate_key(key: &str) -> Result<(), KvError> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }

    Ok(())
}
