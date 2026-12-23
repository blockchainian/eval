use std::collections::BTreeMap;
use std::ops::Bound;

use crate::clock::{Clock, SystemClock};
use crate::entry::{Entry, StoredEntry, WriteMetadata, WriteOptions};
use crate::error::KvError;
use crate::overlay::{MergedPrefixIter, OverlayEntry, TransactionLayer};

/// Transactional in-memory key-value store with per-key TTL and versioning.
#[derive(Debug)]
pub struct KvStore<C: Clock = SystemClock> {
    clock: C,
    base: BTreeMap<String, StoredEntry>,
    transactions: Vec<TransactionLayer>,
}

impl Default for KvStore<SystemClock> {
    fn default() -> Self {
        Self::new()
    }
}

impl KvStore<SystemClock> {
    /// Creates an empty store backed by [`SystemClock`].
    pub fn new() -> Self {
        Self::with_clock(SystemClock::new())
    }
}

impl<C: Clock> KvStore<C> {
    /// Creates an empty store using the provided [`Clock`] implementation.
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            base: BTreeMap::new(),
            transactions: Vec::new(),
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

    /// Returns the current transaction nesting depth (`0` when no transaction is active).
    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    /// Reads the live entry for `key`, or `Ok(None)` if absent or expired.
    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let entry = self
            .resolve_live_entry(key, now_ms)
            .map(|stored| stored.to_entry(key));

        Ok(entry)
    }

    /// Writes `bytes` at `key` unconditionally with no TTL.
    pub fn put(
        &mut self,
        key: impl Into<String>,
        bytes: impl Into<Vec<u8>>,
    ) -> Result<WriteMetadata, KvError> {
        self.put_with_options(key, bytes, WriteOptions::default())
    }

    /// Writes `bytes` at `key` with optional TTL and preconditions.
    pub fn put_with_options(
        &mut self,
        key: impl Into<String>,
        bytes: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, KvError> {
        let key = key.into();
        validate_key(&key)?;

        // Read the clock before mutating state so a panicking Clock cannot corrupt the store.
        let now_ms = self.clock.now_ms();
        let live_version = self
            .resolve_live_entry(&key, now_ms)
            .map(|entry| entry.version);

        // Preconditions are evaluated in strict precedence order.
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

        let next_version = match live_version {
            Some(current_version) => current_version + 1,
            None => 1,
        };
        let expires_at_ms = options
            .ttl_ms
            .map(|ttl_ms| now_ms.saturating_add(ttl_ms));

        let stored = StoredEntry {
            bytes: bytes.into(),
            version: next_version,
            expires_at_ms,
        };

        if let Some(current_tx) = self.transactions.last_mut() {
            current_tx.insert(key, OverlayEntry::Put(stored));
        } else {
            self.base.insert(key, stored);
        }

        Ok(WriteMetadata {
            version: next_version,
            expires_at_ms,
        })
    }

    /// Deletes `key` if a live entry exists, returning `true` if removed or `false` if absent/expired.
    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        if self.resolve_live_entry(key, now_ms).is_none() {
            return Ok(false);
        }

        self.record_delete(key);
        Ok(true)
    }

    /// Deletes `key` only if a live entry exists with `expected_version`.
    pub fn delete_if_version(&mut self, key: &str, expected_version: u64) -> Result<bool, KvError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self
            .resolve_live_entry(key, now_ms)
            .map(|entry| entry.version);

        if live_version != Some(expected_version) {
            return Err(KvError::VersionMismatch {
                key: key.to_owned(),
                expected: expected_version,
                actual: live_version,
            });
        }

        self.record_delete(key);
        Ok(true)
    }

    /// Returns all currently live entries whose keys start with `prefix`, in lexicographical order.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            let iter = self
                .base
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
                .take_while(|(key, _)| key.starts_with(prefix))
                .filter(|(_, entry)| !entry.is_expired(now_ms))
                .map(|(key, entry)| entry.to_entry(key));

            return match limit {
                Some(max_entries) => iter.take(max_entries).collect(),
                None => iter.collect(),
            };
        }

        let iter = MergedPrefixIter::new(&self.base, &self.transactions, prefix, now_ms)
            .map(|(key, entry)| entry.to_entry(key));

        match limit {
            Some(max_entries) => iter.take(max_entries).collect(),
            None => iter.collect(),
        }
    }

    /// Returns the number of currently live keys visible in the current scope.
    pub fn count_live(&self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            return self
                .base
                .values()
                .filter(|entry| !entry.is_expired(now_ms))
                .count();
        }

        MergedPrefixIter::new(&self.base, &self.transactions, "", now_ms).count()
    }

    /// Returns `true` if no live keys are visible in the current scope.
    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            return !self
                .base
                .values()
                .any(|entry| !entry.is_expired(now_ms));
        }

        MergedPrefixIter::new(&self.base, &self.transactions, "", now_ms)
            .next()
            .is_none()
    }

    /// Removes expired entries from the current scope and returns the number removed.
    ///
    /// Inside a transaction, expired entries that shadow an outer scope are replaced with
    /// delete tombstones so previously shadowed outer entries remain hidden.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            let before = self.base.len();
            self.base.retain(|_, entry| !entry.is_expired(now_ms));
            return before - self.base.len();
        }

        let (current_tx, outer_txs) = self
            .transactions
            .split_last_mut()
            .expect("transactions is non-empty");

        let expired_keys: Vec<String> = current_tx
            .iter()
            .filter_map(|(key, overlay)| match overlay {
                OverlayEntry::Put(entry) if entry.is_expired(now_ms) => Some(key.clone()),
                _ => None,
            })
            .collect();

        let removed_count = expired_keys.len();

        for key in expired_keys {
            if has_outer_put(&self.base, outer_txs, &key) {
                current_tx.insert(key, OverlayEntry::Deleted);
            } else {
                current_tx.remove(&key);
            }
        }

        removed_count
    }

    /// Begins a new nested transaction.
    pub fn begin_transaction(&mut self) {
        self.transactions.push(TransactionLayer::new());
    }

    /// Commits the innermost active transaction into its parent transaction or the base store.
    pub fn commit_transaction(&mut self) -> Result<(), KvError> {
        let committed = self
            .transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        if let Some(parent_tx) = self.transactions.last_mut() {
            for (key, change) in committed {
                parent_tx.insert(key, change);
            }
        } else {
            for (key, change) in committed {
                match change {
                    OverlayEntry::Put(entry) => {
                        self.base.insert(key, entry);
                    }
                    OverlayEntry::Deleted => {
                        self.base.remove(&key);
                    }
                }
            }
        }

        Ok(())
    }

    /// Discards the innermost active transaction, restoring visibility to the enclosing scope.
    pub fn rollback_transaction(&mut self) -> Result<(), KvError> {
        self.transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        Ok(())
    }

    fn resolve_live_entry(&self, key: &str, now_ms: u64) -> Option<&StoredEntry> {
        for tx_layer in self.transactions.iter().rev() {
            if let Some(overlay) = tx_layer.get(key) {
                return match overlay {
                    OverlayEntry::Put(entry) if !entry.is_expired(now_ms) => Some(entry),
                    OverlayEntry::Put(_) | OverlayEntry::Deleted => None,
                };
            }
        }

        self.base
            .get(key)
            .filter(|entry| !entry.is_expired(now_ms))
    }

    fn record_delete(&mut self, key: &str) {
        if let Some((current_tx, outer_txs)) = self.transactions.split_last_mut() {
            if has_outer_put(&self.base, outer_txs, key) {
                current_tx.insert(key.to_owned(), OverlayEntry::Deleted);
            } else {
                current_tx.remove(key);
            }
        } else {
            self.base.remove(key);
        }
    }
}

fn validate_key(key: &str) -> Result<(), KvError> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }

    Ok(())
}

/// Returns `true` if the nearest outer scope defining `key` holds a `Put` entry.
fn has_outer_put(
    base: &BTreeMap<String, StoredEntry>,
    outer_txs: &[TransactionLayer],
    key: &str,
) -> bool {
    for tx_layer in outer_txs.iter().rev() {
        if let Some(overlay) = tx_layer.get(key) {
            return matches!(overlay, OverlayEntry::Put(_));
        }
    }

    base.contains_key(key)
}
