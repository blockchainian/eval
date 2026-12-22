use std::collections::BTreeMap;

use crate::clock::{Clock, SystemClock};
use crate::entry::{Entry, EntryMetadata, StoredEntry};
use crate::error::StoreError;
use crate::live_entries::LiveEntries;
use crate::put_options::{check_expected_version, PutOptions};
use crate::transaction::{Change, Transaction};

/// In-memory key-value store with TTLs, per-key versions and nested transactions.
///
/// Every operation acts on the view of the innermost active transaction.
/// Expired entries behave exactly like absent keys.
#[derive(Debug, Default)]
pub struct KvStore<C: Clock = SystemClock> {
    clock: C,
    committed: BTreeMap<String, StoredEntry>,
    /// Active transactions, ordered from the outermost to the innermost.
    transactions: Vec<Transaction>,
}

impl KvStore {
    /// Creates an empty store that runs on system time.
    pub fn new() -> Self {
        Self::with_clock(SystemClock)
    }
}

impl<C: Clock> KvStore<C> {
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            committed: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    // Reads

    /// Returns the live entry for `key`, or `None` if it is missing or expired.
    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        check_key(key)?;

        let live_entry = self.find_live_entry(key, self.clock.now_ms());
        Ok(live_entry.map(|stored_entry| stored_entry.to_entry(key)))
    }

    /// Returns the live entries whose keys start with `prefix`, in key order.
    ///
    /// An empty prefix matches every key, and a `limit` of `None` returns all matches.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.live_entries(prefix)
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, stored_entry)| stored_entry.to_entry(key))
            .collect()
    }

    /// Counts the live entries.
    pub fn len(&self) -> usize {
        self.live_entries("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.live_entries("").next().is_none()
    }

    // Writes and deletes

    /// Writes `value` unconditionally and without expiration.
    pub fn put(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
    ) -> Result<EntryMetadata, StoreError> {
        self.put_with_options(key, value, PutOptions::default())
    }

    /// Writes `value` if every precondition in `options` holds.
    ///
    /// Preconditions are checked in this order: only-if-absent, only-if-present,
    /// expected version.
    pub fn put_with_options(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: PutOptions,
    ) -> Result<EntryMetadata, StoreError> {
        check_key(key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self.find_live_version(key, now_ms);
        options.check_preconditions(key, live_version)?;

        let metadata = EntryMetadata {
            version: live_version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };
        let stored_entry = StoredEntry {
            value: value.into(),
            metadata,
        };
        self.apply_change(key.to_owned(), Change::Put(stored_entry));

        Ok(metadata)
    }

    /// Deletes `key` and returns whether a live entry was removed.
    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        check_key(key)?;

        let live_version = self.find_live_version(key, self.clock.now_ms());
        if live_version.is_none() {
            return Ok(false);
        }

        self.apply_change(key.to_owned(), Change::Delete);
        Ok(true)
    }

    /// Deletes `key` if its live entry has version `expected_version`.
    ///
    /// Returns `true` on success; an absent key is a version mismatch.
    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        check_key(key)?;

        let live_version = self.find_live_version(key, self.clock.now_ms());
        check_expected_version(key, expected_version, live_version)?;

        self.apply_change(key.to_owned(), Change::Delete);
        Ok(true)
    }

    /// Removes the expired entries of the innermost scope and returns how many
    /// were removed.
    ///
    /// The scope is the innermost active transaction, or the committed entries
    /// when there is none. Entries that a removed one shadowed stay hidden.
    pub fn remove_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if let Some(transaction) = self.transactions.last_mut() {
            return transaction.remove_expired(now_ms);
        }

        let count_before = self.committed.len();
        self.committed
            .retain(|_, stored_entry| stored_entry.is_live_at(now_ms));
        count_before - self.committed.len()
    }

    // Transactions

    /// Begins a transaction nested inside the innermost active one, if any.
    pub fn begin_transaction(&mut self) {
        self.transactions.push(Transaction::default());
    }

    /// Returns the number of active transactions.
    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    /// Moves the innermost transaction's changes into its enclosing scope.
    pub fn commit_transaction(&mut self) -> Result<(), StoreError> {
        let transaction = self.end_innermost_transaction()?;

        for (key, change) in transaction.changes {
            self.apply_change(key, change);
        }

        Ok(())
    }

    /// Discards the innermost transaction's changes.
    pub fn rollback_transaction(&mut self) -> Result<(), StoreError> {
        self.end_innermost_transaction()?;
        Ok(())
    }

    // Internals

    fn end_innermost_transaction(&mut self) -> Result<Transaction, StoreError> {
        self.transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)
    }

    fn live_entries<'a>(&'a self, prefix: &'a str) -> LiveEntries<'a> {
        LiveEntries::with_prefix(
            &self.committed,
            &self.transactions,
            prefix,
            self.clock.now_ms(),
        )
    }

    fn find_live_entry(&self, key: &str, now_ms: u64) -> Option<&StoredEntry> {
        let innermost_change = self
            .transactions
            .iter()
            .rev()
            .find_map(|transaction| transaction.changes.get(key));

        let visible_entry = match innermost_change {
            Some(change) => change.stored_entry(),
            None => self.committed.get(key),
        };

        visible_entry.filter(|stored_entry| stored_entry.is_live_at(now_ms))
    }

    fn find_live_version(&self, key: &str, now_ms: u64) -> Option<u64> {
        self.find_live_entry(key, now_ms)
            .map(|stored_entry| stored_entry.metadata.version)
    }

    /// Records a change in the innermost transaction, or in the committed
    /// entries when no transaction is active.
    fn apply_change(&mut self, key: String, change: Change) {
        if let Some(transaction) = self.transactions.last_mut() {
            transaction.changes.insert(key, change);
            return;
        }

        match change {
            Change::Put(stored_entry) => {
                self.committed.insert(key, stored_entry);
            }
            Change::Delete => {
                self.committed.remove(&key);
            }
        }
    }
}

fn check_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }

    Ok(())
}
