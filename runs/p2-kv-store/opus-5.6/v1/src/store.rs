use std::collections::{BTreeMap, HashMap};
use std::mem;
use std::ops::Bound;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

#[derive(Debug)]
struct StoredEntry {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl StoredEntry {
    fn is_live(&self, now_ms: u64) -> bool {
        match self.meta.expires_at_ms {
            Some(expires_at_ms) => now_ms < expires_at_ms,
            None => true,
        }
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

/// What each key written by a transaction held when that transaction began;
/// `None` means the key was not stored.
type UndoLog = HashMap<String, Option<StoredEntry>>;

/// In-memory key-value store with TTL, per-key versions and nested transactions.
///
/// `entries` always holds the view seen by the innermost transaction, so reads
/// cost the same at any nesting depth. Each open transaction keeps an undo log:
/// rolling back replays it, and committing hands it to the parent.
pub struct KvStore<C: Clock> {
    clock: C,
    entries: BTreeMap<String, StoredEntry>,
    /// One log per open transaction, innermost last.
    undo_logs: Vec<UndoLog>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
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
        require_non_empty(key)?;

        let live_entry = self.find_live(key, self.clock.now_ms());
        Ok(live_entry.map(|stored| stored.to_entry(key)))
    }

    /// Writes `value` if every precondition in `options` holds; otherwise
    /// returns the first violated one and leaves the store unchanged.
    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        require_non_empty(&key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self.find_live_version(&key, now_ms);

        if options.only_if_absent && live_version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && live_version.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected_version) = options.expected_version {
            require_version(&key, expected_version, live_version)?;
        }

        let meta = EntryMeta {
            version: live_version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };
        let new_entry = StoredEntry {
            value,
            meta: meta.clone(),
        };
        self.replace_entry(key, Some(new_entry));

        Ok(meta)
    }

    /// Returns whether a live key was removed.
    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        require_non_empty(key)?;

        if self.find_live(key, self.clock.now_ms()).is_none() {
            return Ok(false);
        }

        self.replace_entry(key.to_owned(), None);
        Ok(true)
    }

    /// Removes the key only if it is live at `expected_version`.
    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        require_non_empty(key)?;

        let live_version = self.find_live_version(key, self.clock.now_ms());
        require_version(key, expected_version, live_version)?;

        self.replace_entry(key.to_owned(), None);
        Ok(true)
    }

    /// Returns live entries whose key starts with `prefix`, in key order.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.clock.now_ms();
        let from_prefix = (Bound::Included(prefix), Bound::Unbounded);

        self.entries
            .range::<str, _>(from_prefix)
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, stored)| stored.is_live(now_ms))
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, stored)| stored.to_entry(key))
            .collect()
    }

    /// Counts live keys by visiting every stored entry.
    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();

        self.entries
            .values()
            .filter(|stored| stored.is_live(now_ms))
            .count()
    }

    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.now_ms();

        !self.entries.values().any(|stored| stored.is_live(now_ms))
    }

    /// Removes expired entries and returns how many were removed.
    ///
    /// Inside a transaction, only entries written by the innermost transaction
    /// are removed. A purged key stays absent: the older entry it replaced
    /// comes back only on rollback.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();
        let stored_count_before = self.entries.len();

        match self.undo_logs.last() {
            None => self.entries.retain(|_, stored| stored.is_live(now_ms)),
            Some(undo_log) => {
                // These keys are already in the undo log, so removal needs no new record.
                for key in undo_log.keys() {
                    let is_expired = self
                        .entries
                        .get(key)
                        .is_some_and(|stored| !stored.is_live(now_ms));

                    if is_expired {
                        self.entries.remove(key);
                    }
                }
            }
        }

        stored_count_before - self.entries.len()
    }

    pub fn begin(&mut self) {
        self.undo_logs.push(UndoLog::new());
    }

    /// Folds the innermost transaction into its parent, or into the base store
    /// when it is the outermost one.
    pub fn commit(&mut self) -> Result<(), StoreError> {
        let committed_log = self
            .undo_logs
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        if let Some(parent_log) = self.undo_logs.last_mut() {
            merge_into_parent_log(parent_log, committed_log);
        }

        Ok(())
    }

    /// Restores every key written by the innermost transaction.
    pub fn rollback(&mut self) -> Result<(), StoreError> {
        let undo_log = self
            .undo_logs
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        for (key, previous_entry) in undo_log {
            match previous_entry {
                Some(stored) => {
                    self.entries.insert(key, stored);
                }
                None => {
                    self.entries.remove(&key);
                }
            }
        }

        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.undo_logs.len()
    }

    fn find_live(&self, key: &str, now_ms: u64) -> Option<&StoredEntry> {
        self.entries
            .get(key)
            .filter(|stored| stored.is_live(now_ms))
    }

    fn find_live_version(&self, key: &str, now_ms: u64) -> Option<u64> {
        self.find_live(key, now_ms)
            .map(|stored| stored.meta.version)
    }

    /// Stores `new_entry`, or removes the key when it is `None`, and records the
    /// replaced entry if this is the innermost transaction's first write to the key.
    fn replace_entry(&mut self, key: String, new_entry: Option<StoredEntry>) {
        let Some(undo_log) = self.undo_logs.last_mut() else {
            match new_entry {
                Some(stored) => {
                    self.entries.insert(key, stored);
                }
                None => {
                    self.entries.remove(&key);
                }
            }
            return;
        };

        let previous_entry = match new_entry {
            Some(stored) => self.entries.insert(key.clone(), stored),
            None => self.entries.remove(&key),
        };
        undo_log.entry(key).or_insert(previous_entry);
    }
}

fn require_non_empty(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }

    Ok(())
}

fn require_version(
    key: &str,
    expected_version: u64,
    live_version: Option<u64>,
) -> Result<(), StoreError> {
    if live_version != Some(expected_version) {
        return Err(StoreError::VersionMismatch {
            key: key.to_owned(),
            expected: expected_version,
            actual: live_version,
        });
    }

    Ok(())
}

/// Merges a committed child's undo log into its parent's. Where both recorded a
/// key, the parent's record is older and wins.
fn merge_into_parent_log(parent_log: &mut UndoLog, child_log: UndoLog) {
    // Move the smaller log so a large one is not re-copied at every nesting level.
    if child_log.len() > parent_log.len() {
        let older_records = mem::replace(parent_log, child_log);
        parent_log.extend(older_records);
        return;
    }

    for (key, previous_entry) in child_log {
        parent_log.entry(key).or_insert(previous_entry);
    }
}
