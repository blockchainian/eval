use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};
use std::sync::atomic::AtomicU64;

use crate::clock::Clock;
use crate::{Entry, StoreError, WriteMetadata, WriteOptions};

/// An in-memory store whose active transactions are visible to all operations.
#[derive(Debug)]
pub struct KvStore {
    clock: Clock,
    entries: BTreeMap<String, Entry>,
    // A None value is a deletion that hides entries in enclosing scopes.
    transactions: Vec<BTreeMap<String, Option<Entry>>>,
}

impl Default for KvStore {
    fn default() -> Self {
        Self {
            clock: Clock::System,
            entries: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }
}

impl KvStore {
    /// Creates an empty store using system time.
    pub fn new() -> Self {
        Self::default()
    }

    /// Creates an empty store with an adjustable clock.
    pub fn with_manual_time(timestamp_ms: u64) -> Self {
        Self {
            clock: Clock::Manual(AtomicU64::new(timestamp_ms)),
            ..Self::default()
        }
    }

    /// Returns the current timestamp in milliseconds.
    pub fn now_ms(&self) -> u64 {
        self.clock.now_ms()
    }

    /// Sets the manual clock to an absolute timestamp in milliseconds.
    ///
    /// Panics if the store uses the system clock.
    pub fn set_time(&self, timestamp_ms: u64) {
        self.clock.set(timestamp_ms);
    }

    /// Advances the manual clock with saturation and returns its new timestamp.
    ///
    /// Panics if the store uses the system clock.
    pub fn advance_time(&self, elapsed_ms: u64) -> u64 {
        self.clock.advance(elapsed_ms)
    }

    /// Returns a copy of the live entry, if any.
    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;

        Ok(self.find_live(key, self.now_ms()).cloned())
    }

    /// Writes a value unconditionally and without expiration.
    pub fn put(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
    ) -> Result<WriteMetadata, StoreError> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    /// Writes a value with the specified preconditions and expiration.
    pub fn put_with_options(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, StoreError> {
        validate_key(key)?;

        let now_ms = self.now_ms();
        let actual = self.find_live(key, now_ms).map(|entry| entry.version);
        if options.only_if_absent && actual.is_some() {
            return Err(StoreError::KeyAlreadyExists { key: key.into() });
        }
        if options.only_if_present && actual.is_none() {
            return Err(StoreError::KeyNotFound { key: key.into() });
        }
        if let Some(expected) = options.expected_version {
            check_version(key, expected, actual)?;
        }

        let version = actual.map_or(1, |version| version + 1);
        let expires_at = options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms));
        let entry = Entry {
            key: key.into(),
            value: value.into(),
            version,
            expires_at,
        };
        self.record(key.into(), Some(entry));

        Ok(WriteMetadata {
            version,
            expires_at,
        })
    }

    /// Deletes a key and reports whether a live entry was removed.
    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        self.delete_matching(key, None)
    }

    /// Deletes a live key only if its version matches.
    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, StoreError> {
        self.delete_matching(key, Some(expected))
    }

    /// Returns live entries with the given prefix in key order.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now_ms = self.now_ms();
        self.collect_visible(prefix, now_ms)
            .into_values()
            .take(limit.unwrap_or(usize::MAX))
            .cloned()
            .collect()
    }

    /// Returns the number of live keys in the current view.
    pub fn len(&self) -> usize {
        self.collect_visible("", self.now_ms()).len()
    }

    /// Reports whether the current view contains any live keys.
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Removes expired entries belonging to the current scope.
    ///
    /// Inside a transaction, each removed entry becomes a deletion so that
    /// entries in enclosing scopes remain hidden.
    pub fn cleanup_expired(&mut self) -> usize {
        let now_ms = self.now_ms();
        if let Some(transaction) = self.transactions.last_mut() {
            let mut removed = 0;
            for change in transaction.values_mut() {
                if change
                    .as_ref()
                    .is_some_and(|entry| entry.is_expired(now_ms))
                {
                    *change = None;
                    removed += 1;
                }
            }
            removed
        } else {
            let before = self.entries.len();
            self.entries.retain(|_, entry| !entry.is_expired(now_ms));
            before - self.entries.len()
        }
    }

    /// Opens a new transaction inside the current scope.
    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    /// Returns the current nesting depth.
    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    /// Applies the innermost transaction's changes to its enclosing scope.
    pub fn commit(&mut self) -> Result<(), StoreError> {
        let transaction = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        for (key, change) in transaction {
            self.record(key, change);
        }
        Ok(())
    }

    /// Discards the innermost transaction's changes.
    pub fn rollback(&mut self) -> Result<(), StoreError> {
        self.transactions
            .pop()
            .map(|_| ())
            .ok_or(StoreError::NoActiveTransaction)
    }

    fn find_live(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        for transaction in self.transactions.iter().rev() {
            if let Some(change) = transaction.get(key) {
                return change.as_ref().filter(|entry| !entry.is_expired(now_ms));
            }
        }

        self.entries
            .get(key)
            .filter(|entry| !entry.is_expired(now_ms))
    }

    fn collect_visible<'a>(&'a self, prefix: &'a str, now_ms: u64) -> BTreeMap<&'a str, &'a Entry> {
        let mut visible: BTreeMap<_, _> = with_prefix(&self.entries, prefix)
            .filter(|(_, entry)| !entry.is_expired(now_ms))
            .collect();

        for transaction in &self.transactions {
            for (key, change) in with_prefix(transaction, prefix) {
                if let Some(entry) = change.as_ref().filter(|entry| !entry.is_expired(now_ms)) {
                    visible.insert(key, entry);
                } else {
                    visible.remove(key);
                }
            }
        }
        visible
    }

    fn delete_matching(&mut self, key: &str, expected: Option<u64>) -> Result<bool, StoreError> {
        validate_key(key)?;

        let actual = self
            .find_live(key, self.now_ms())
            .map(|entry| entry.version);
        if let Some(expected) = expected {
            check_version(key, expected, actual)?;
        }
        if actual.is_none() {
            return Ok(false);
        }

        self.record(key.into(), None);
        Ok(true)
    }

    fn record(&mut self, key: String, change: Option<Entry>) {
        if let Some(transaction) = self.transactions.last_mut() {
            transaction.insert(key, change);
        } else if let Some(entry) = change {
            self.entries.insert(key, entry);
        } else {
            self.entries.remove(&key);
        }
    }
}

fn with_prefix<'a, V>(
    entries: &'a BTreeMap<String, V>,
    prefix: &'a str,
) -> impl Iterator<Item = (&'a str, &'a V)> {
    entries
        .range::<str, _>((Included(prefix), Unbounded))
        .take_while(move |(key, _)| key.starts_with(prefix))
        .map(|(key, value)| (key.as_str(), value))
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
            key: key.into(),
            expected,
            actual,
        });
    }
    Ok(())
}
