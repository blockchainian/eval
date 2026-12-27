use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Entry, PutOptions, StoreError, SystemClock, WriteMetadata};

// Each key keeps its state before the first change in this transaction.
type UndoLog = BTreeMap<String, Option<Entry>>;

pub struct KvStore<C = SystemClock> {
    clock: C,
    entries: BTreeMap<String, Entry>,
    undo_logs: Vec<UndoLog>,
}

impl Default for KvStore {
    fn default() -> Self {
        Self::new()
    }
}

impl KvStore {
    pub fn new() -> Self {
        Self::with_clock(SystemClock)
    }
}

impl<C: Clock> KvStore<C> {
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            entries: BTreeMap::new(),
            undo_logs: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;
        Ok(self.live_entry(key, self.clock.now_ms()).cloned())
    }

    pub fn put(&mut self, key: &str, value: Vec<u8>) -> Result<WriteMetadata, StoreError> {
        self.put_with_options(key, value, PutOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: &str,
        value: Vec<u8>,
        options: PutOptions,
    ) -> Result<WriteMetadata, StoreError> {
        validate_key(key)?;
        let now_ms = self.clock.now_ms();
        let current_version = self.live_entry(key, now_ms).map(|entry| entry.version);
        if options.if_absent && current_version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key: key.into() });
        }
        if options.if_present && current_version.is_none() {
            return Err(StoreError::KeyNotFound { key: key.into() });
        }
        if let Some(expected) = options.expected_version {
            check_version(key, expected, current_version)?;
        }

        let version = current_version.unwrap_or(0) + 1;
        let expires_at_ms = options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl));
        let entry = Entry {
            key: key.into(),
            value,
            version,
            expires_at_ms,
        };
        let previous = self.entries.insert(key.into(), entry);
        self.record_change(key, previous);
        Ok(WriteMetadata {
            version,
            expires_at_ms,
        })
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;
        if self.live_entry(key, self.clock.now_ms()).is_none() {
            return Ok(false);
        }
        self.remove_entry(key);
        Ok(true)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, StoreError> {
        validate_key(key)?;
        let current = self.live_entry(key, self.clock.now_ms());
        check_version(key, expected, current.map(|entry| entry.version))?;
        self.remove_entry(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.clock.now_ms();
        self.entries
            .range::<str, _>((Included(prefix), Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .map(|(_, entry)| entry)
            .filter(|entry| !entry.is_expired(now_ms))
            .take(limit.unwrap_or(usize::MAX))
            .cloned()
            .collect()
    }

    pub fn len(&self) -> usize {
        self.live_entries().count()
    }

    pub fn is_empty(&self) -> bool {
        self.live_entries().next().is_none()
    }

    /// In a transaction, only entries written in the innermost scope are eligible.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();
        let previous_count = self.entries.len();
        if let Some(log) = self.undo_logs.last() {
            // The log already holds the original entries for rollback.
            for key in log.keys() {
                if self.entries.get(key).is_some_and(|e| e.is_expired(now_ms)) {
                    self.entries.remove(key);
                }
            }
        } else {
            self.entries.retain(|_, entry| !entry.is_expired(now_ms));
        }
        previous_count - self.entries.len()
    }

    pub fn transaction_depth(&self) -> usize {
        self.undo_logs.len()
    }

    pub fn begin(&mut self) {
        self.undo_logs.push(UndoLog::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let mut log = self
            .undo_logs
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        if let Some(parent) = self.undo_logs.last_mut() {
            // Merge the smaller log into the larger one. Parent snapshots win.
            if parent.len() < log.len() {
                log.extend(std::mem::take(parent));
                *parent = log;
            } else {
                for (key, previous) in log {
                    parent.entry(key).or_insert(previous);
                }
            }
        }
        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        let log = self
            .undo_logs
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        for (key, previous) in log {
            if let Some(entry) = previous {
                self.entries.insert(key, entry);
            } else {
                self.entries.remove(&key);
            }
        }
        Ok(())
    }

    fn live_entry(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        self.entries
            .get(key)
            .filter(|entry| !entry.is_expired(now_ms))
    }

    fn live_entries(&self) -> impl Iterator<Item = &Entry> {
        let now_ms = self.clock.now_ms();
        self.entries.values().filter(move |e| !e.is_expired(now_ms))
    }

    fn remove_entry(&mut self, key: &str) {
        let previous = self.entries.remove(key);
        self.record_change(key, previous);
    }

    fn record_change(&mut self, key: &str, previous: Option<Entry>) {
        if let Some(log) = self.undo_logs.last_mut() {
            log.entry(key.into()).or_insert(previous);
        }
    }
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
