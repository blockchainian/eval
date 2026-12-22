use std::sync::Arc;

use crate::clock::{Clock, SystemClock};
use crate::entry::{Entry, WriteMetadata};
use crate::error::KvError;
use crate::record_table::{Record, RecordTable};
use crate::undo_log::UndoLog;
use crate::write_options::{check_version, WriteOptions};

/// In-memory key-value store with TTLs, per-key versions and nested transactions.
///
/// `visible_records` always holds the view of the innermost transaction. Each open transaction
/// keeps an undo log, so reads cost the same at any nesting depth.
#[derive(Debug, Default)]
pub struct KvStore<C: Clock = SystemClock> {
    clock: C,
    visible_records: RecordTable,
    /// One log per open transaction, outermost first.
    undo_logs: Vec<UndoLog>,
}

impl KvStore<SystemClock> {
    /// Creates an empty store that runs on the system clock.
    pub fn new() -> Self {
        Self::default()
    }
}

impl<C: Clock> KvStore<C> {
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            visible_records: RecordTable::default(),
            undo_logs: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    // Reads

    /// Returns the live entry of `key`, or `None` if it is missing or expired.
    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        reject_empty_key(key)?;

        let live_record = self.visible_records.get_live(key, self.clock.now_ms());
        Ok(live_record.map(|record| build_entry(key, record)))
    }

    /// Returns live entries whose key starts with `prefix`, ordered by key.
    /// An empty prefix matches every key; a `limit` of `None` returns all matches.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.visible_records
            .iter_live_with_prefix(prefix, self.clock.now_ms())
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| build_entry(key, record))
            .collect()
    }

    /// Returns the number of live keys.
    pub fn len(&self) -> usize {
        self.visible_records.count_live(self.clock.now_ms())
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    // Writes

    /// Writes unconditionally, without a TTL.
    pub fn put(&mut self, key: &str, value: impl Into<Vec<u8>>) -> Result<WriteMetadata, KvError> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    /// Writes with an optional TTL if every precondition in `options` holds.
    pub fn put_with_options(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, KvError> {
        reject_empty_key(key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self.find_live_version(key, now_ms);
        options.check_preconditions(key, live_version)?;

        let metadata = WriteMetadata {
            version: live_version.map_or(1, |version| version + 1),
            expires_at_ms: options.expires_at_ms(now_ms),
        };
        let record = Record {
            value: value.into(),
            version: metadata.version,
            expires_at_ms: metadata.expires_at_ms,
        };
        self.change_record(Arc::from(key), Some(record));

        Ok(metadata)
    }

    /// Removes `key`. Returns whether a live entry was removed.
    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        reject_empty_key(key)?;

        let live_version = self.find_live_version(key, self.clock.now_ms());
        if live_version.is_none() {
            return Ok(false);
        }

        self.change_record(Arc::from(key), None);
        Ok(true)
    }

    /// Removes `key` if its live entry has `expected_version`; fails otherwise.
    /// Always returns `true` on success.
    pub fn delete_if_version(&mut self, key: &str, expected_version: u64) -> Result<bool, KvError> {
        reject_empty_key(key)?;

        let live_version = self.find_live_version(key, self.clock.now_ms());
        check_version(key, expected_version, live_version)?;

        self.change_record(Arc::from(key), None);
        Ok(true)
    }

    /// Removes expired entries of the current scope and returns how many were removed.
    ///
    /// Inside a transaction, the scope is the entries written by the innermost transaction,
    /// including those of nested transactions committed into it. Entries they replaced in outer
    /// scopes stay hidden.
    pub fn remove_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();
        let innermost_log = self.undo_logs.last();

        let expired_keys: Vec<Arc<str>> = self
            .visible_records
            .iter_expired_keys(now_ms)
            .filter(|key| innermost_log.is_none_or(|undo_log| undo_log.contains(key)))
            .cloned()
            .collect();
        let removed_count = expired_keys.len();

        for key in expired_keys {
            self.change_record(key, None);
        }

        removed_count
    }

    // Transactions

    /// Opens a transaction, nested in the current one if there is one.
    pub fn begin_transaction(&mut self) {
        self.undo_logs.push(UndoLog::default());
    }

    /// Returns the number of open transactions.
    pub fn transaction_depth(&self) -> usize {
        self.undo_logs.len()
    }

    /// Commits the innermost transaction into its parent, or into the store if it has none.
    pub fn commit(&mut self) -> Result<(), KvError> {
        let committed_log = self.undo_logs.pop().ok_or(KvError::NoActiveTransaction)?;

        if let Some(parent_log) = self.undo_logs.last_mut() {
            parent_log.absorb_nested(committed_log);
        }

        Ok(())
    }

    /// Discards the changes of the innermost transaction.
    pub fn rollback(&mut self) -> Result<(), KvError> {
        let discarded_log = self.undo_logs.pop().ok_or(KvError::NoActiveTransaction)?;

        for (key, original_record) in discarded_log.into_original_records() {
            self.visible_records.replace(key, original_record);
        }

        Ok(())
    }

    // Helpers

    fn find_live_version(&self, key: &str, now_ms: u64) -> Option<u64> {
        self.visible_records
            .get_live(key, now_ms)
            .map(|record| record.version)
    }

    /// Sets or removes a record so that the innermost transaction can undo it.
    fn change_record(&mut self, key: Arc<str>, record: Option<Record>) {
        let previous_record = self.visible_records.replace(Arc::clone(&key), record);

        if let Some(innermost_log) = self.undo_logs.last_mut() {
            innermost_log.remember(key, previous_record);
        }
    }
}

fn reject_empty_key(key: &str) -> Result<(), KvError> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }

    Ok(())
}

fn build_entry(key: &str, record: &Record) -> Entry {
    Entry {
        key: key.to_owned(),
        value: record.value.clone(),
        version: record.version,
        expires_at_ms: record.expires_at_ms,
    }
}
