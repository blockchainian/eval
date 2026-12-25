use std::sync::Arc;

use crate::clock::{Clock, SystemClock};
use crate::entry::{Entry, WriteMetadata};
use crate::entry_table::EntryTable;
use crate::error::KvError;
use crate::transaction::Transaction;
use crate::write_options::{check_version, WriteOptions};

/// An in-memory key-value store with TTLs, versions, and nested transactions.
///
/// Expired entries behave exactly like absent keys.
#[derive(Debug, Default)]
pub struct KvStore<C: Clock = SystemClock> {
    clock: C,
    /// The currently visible state, including all uncommitted changes.
    table: EntryTable,
    /// Active transactions, outermost first.
    transactions: Vec<Transaction>,
}

impl KvStore {
    /// Creates an empty store that uses real system time.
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

    pub fn get(&self, key: &str) -> Result<Option<&Entry>, KvError> {
        reject_empty_key(key)?;

        Ok(self.table.get_live(key, self.clock.now_millis()))
    }

    /// Returns live entries whose keys start with `prefix`, ordered by key.
    ///
    /// An empty prefix matches every key, and no limit returns every match.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<&Entry> {
        let limit = limit.unwrap_or(usize::MAX);

        self.table
            .scan_live(prefix, limit, self.clock.now_millis())
    }

    /// Returns the number of live keys.
    pub fn len(&self) -> usize {
        self.table.count_live(self.clock.now_millis())
    }

    pub fn is_empty(&self) -> bool {
        !self.table.has_live(self.clock.now_millis())
    }

    // Writes and deletes

    /// Writes unconditionally, without an expiration.
    pub fn set(&mut self, key: &str, value: impl Into<Vec<u8>>) -> Result<WriteMetadata, KvError> {
        self.set_with(key, value, WriteOptions::default())
    }

    /// Writes if every precondition in `options` holds; otherwise changes nothing.
    pub fn set_with(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, KvError> {
        reject_empty_key(key)?;

        let now_millis = self.clock.now_millis();
        let live_entry = self.table.get_live(key, now_millis);
        options.check_preconditions(key, live_entry)?;

        let metadata = WriteMetadata {
            version: live_entry.map_or(1, |entry| entry.version() + 1),
            expires_at_millis: options
                .ttl_millis
                .map(|ttl_millis| now_millis.saturating_add(ttl_millis)),
        };
        self.insert_entry(Entry {
            key: Arc::from(key),
            value: value.into(),
            metadata,
        });

        Ok(metadata)
    }

    /// Deletes the key and returns whether it had a live entry.
    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        reject_empty_key(key)?;

        let has_live_entry = self
            .table
            .get_live(key, self.clock.now_millis())
            .is_some();
        if has_live_entry {
            self.remove_entry(key);
        }

        Ok(has_live_entry)
    }

    /// Deletes the key if its live entry has the expected version.
    ///
    /// Returns `true` on success and a version mismatch error otherwise.
    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, KvError> {
        reject_empty_key(key)?;

        let live_entry = self.table.get_live(key, self.clock.now_millis());
        check_version(key, live_entry, expected_version)?;
        self.remove_entry(key);

        Ok(true)
    }

    /// Removes the current scope's expired entries and returns how many there were.
    ///
    /// Inside a transaction, the scope is the entries written by the innermost
    /// transaction; entries they shadow in outer scopes stay hidden.
    pub fn purge_expired(&mut self) -> usize {
        let now_millis = self.clock.now_millis();
        let expired_keys: Vec<Arc<str>> = match self.transactions.last() {
            Some(transaction) => transaction
                .changed_keys()
                .filter(|key| self.table.has_expired(key, now_millis))
                .cloned()
                .collect(),
            None => self.table.iter_expired_keys(now_millis).cloned().collect(),
        };

        for key in &expired_keys {
            self.remove_entry(key);
        }

        expired_keys.len()
    }

    // Transactions

    /// Starts a transaction nested inside the innermost active one, if any.
    pub fn begin_transaction(&mut self) {
        self.transactions.push(Transaction::default());
    }

    /// Commits the innermost transaction into its parent, or into the store if it has none.
    pub fn commit_transaction(&mut self) -> Result<(), KvError> {
        let committed = self
            .transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            parent.merge_nested(committed);
        }

        Ok(())
    }

    /// Discards the innermost transaction's changes.
    pub fn rollback_transaction(&mut self) -> Result<(), KvError> {
        let discarded = self
            .transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;
        discarded.undo(&mut self.table);

        Ok(())
    }

    /// Returns the number of active nested transactions.
    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    // Table changes recorded in the innermost transaction

    fn insert_entry(&mut self, entry: Entry) {
        let key = Arc::clone(&entry.key);
        let replaced_entry = self.table.insert(entry);

        if let Some(transaction) = self.transactions.last_mut() {
            transaction.record_change(key, replaced_entry);
        }
    }

    fn remove_entry(&mut self, key: &str) {
        let Some(removed_entry) = self.table.remove(key) else {
            return;
        };

        if let Some(transaction) = self.transactions.last_mut() {
            transaction.record_change(Arc::clone(&removed_entry.key), Some(removed_entry));
        }
    }
}

fn reject_empty_key(key: &str) -> Result<(), KvError> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }

    Ok(())
}
