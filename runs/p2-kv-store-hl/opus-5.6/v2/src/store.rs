use std::sync::Arc;

use crate::clock::{Clock, SystemClock};
use crate::entry::{Entry, WriteMetadata};
use crate::entry_table::{EntryTable, StoredEntry};
use crate::error::KvError;
use crate::transaction::Transaction;
use crate::write_options::{check_version, WriteOptions};

/// In-memory key-value store with TTLs, versions and nested transactions.
///
/// Expired entries behave exactly like absent keys in every operation.
#[derive(Debug, Default)]
pub struct KvStore<C: Clock = SystemClock> {
    clock: C,
    /// The currently visible view, including uncommitted changes.
    table: EntryTable,
    /// Active transactions, outermost first.
    transactions: Vec<Transaction>,
}

impl KvStore<SystemClock> {
    pub fn new() -> Self {
        Self::default()
    }
}

impl<C: Clock> KvStore<C> {
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            table: EntryTable::default(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    // Reads

    /// Returns the live entry for `key`, or `None` if it is missing or expired.
    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        check_key(key)?;

        let live_entry = self.table.get_live(key, self.clock.now_millis());
        Ok(live_entry.map(|stored_entry| copy_entry(key, stored_entry)))
    }

    /// Returns live entries whose keys start with `prefix`, in key order.
    ///
    /// An empty prefix matches every key; a `limit` of `None` returns all matches.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.table
            .iter_live_with_prefix(prefix, self.clock.now_millis())
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, stored_entry)| copy_entry(key, stored_entry))
            .collect()
    }

    /// Returns the number of live entries.
    pub fn len(&self) -> usize {
        self.table.count_live(self.clock.now_millis())
    }

    /// Returns whether there are no live entries.
    pub fn is_empty(&self) -> bool {
        !self.table.has_live(self.clock.now_millis())
    }

    // Writes

    /// Writes unconditionally, with no expiration.
    pub fn set(&mut self, key: &str, value: impl Into<Vec<u8>>) -> Result<WriteMetadata, KvError> {
        self.set_with_options(key, value, &WriteOptions::default())
    }

    /// Writes with an optional TTL if every precondition in `options` holds.
    pub fn set_with_options(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: &WriteOptions,
    ) -> Result<WriteMetadata, KvError> {
        check_key(key)?;

        let now_millis = self.clock.now_millis();
        let live_version = self.find_live_version(key, now_millis);
        options.check_preconditions(key, live_version)?;

        let metadata = WriteMetadata {
            version: live_version.map_or(1, |version| version + 1),
            expires_at_millis: options.compute_expiration(now_millis),
        };
        let new_entry = StoredEntry {
            value: value.into(),
            version: metadata.version,
            expires_at_millis: metadata.expires_at_millis,
        };

        let key: Arc<str> = Arc::from(key);
        let replaced_entry = self.table.insert(key.clone(), new_entry);
        self.record_change(key, replaced_entry);

        Ok(metadata)
    }

    // Deletes

    /// Deletes `key` and returns whether a live entry was removed.
    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        check_key(key)?;

        let now_millis = self.clock.now_millis();
        if self.find_live_version(key, now_millis).is_none() {
            return Ok(false);
        }

        self.remove_entry(key);
        Ok(true)
    }

    /// Deletes `key` if its live version is `expected_version`.
    ///
    /// Returns `true` on success; a missing key is a version mismatch.
    pub fn delete_if_version(&mut self, key: &str, expected_version: u64) -> Result<bool, KvError> {
        check_key(key)?;

        let now_millis = self.clock.now_millis();
        let live_version = self.find_live_version(key, now_millis);
        check_version(key, expected_version, live_version)?;

        self.remove_entry(key);
        Ok(true)
    }

    /// Removes expired entries in the current scope and returns how many.
    ///
    /// Outside a transaction the scope is the whole store. Inside one it is
    /// only what the innermost transaction wrote; entries from outer scopes that
    /// those writes replaced stay hidden.
    pub fn remove_expired(&mut self) -> usize {
        let now_millis = self.clock.now_millis();

        match self.transactions.last() {
            Some(transaction) => transaction.remove_expired_writes(&mut self.table, now_millis),
            None => self.table.remove_all_expired(now_millis),
        }
    }

    // Transactions

    /// Begins a transaction, nested in the active one if there is one.
    pub fn begin(&mut self) {
        self.transactions.push(Transaction::default());
    }

    /// Merges the innermost transaction into its parent, or makes it permanent
    /// if it is the outermost.
    pub fn commit(&mut self) -> Result<(), KvError> {
        let committed = self
            .transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            parent.absorb(committed);
        }

        Ok(())
    }

    /// Discards the changes of the innermost transaction.
    pub fn rollback(&mut self) -> Result<(), KvError> {
        let discarded = self
            .transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        discarded.undo(&mut self.table);
        Ok(())
    }

    /// Returns the number of active transactions.
    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    // Internal helpers

    fn find_live_version(&self, key: &str, now_millis: u64) -> Option<u64> {
        self.table
            .get_live(key, now_millis)
            .map(|stored_entry| stored_entry.version)
    }

    fn remove_entry(&mut self, key: &str) {
        let key: Arc<str> = Arc::from(key);
        let removed_entry = self.table.remove(&key);
        self.record_change(key, removed_entry);
    }

    fn record_change(&mut self, key: Arc<str>, replaced_entry: Option<StoredEntry>) {
        if let Some(transaction) = self.transactions.last_mut() {
            transaction.record_change(key, replaced_entry);
        }
    }
}

fn check_key(key: &str) -> Result<(), KvError> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }

    Ok(())
}

fn copy_entry(key: &str, stored_entry: &StoredEntry) -> Entry {
    Entry {
        key: key.to_owned(),
        value: stored_entry.value.clone(),
        version: stored_entry.version,
        expires_at_millis: stored_entry.expires_at_millis,
    }
}
