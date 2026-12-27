use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::mem;
use std::ops::Bound;
use std::sync::Arc;

use crate::clock::{Clock, SystemClock};
use crate::errors::KvError;
use crate::types::{Entry, EntryMetadata, WriteOptions};

/// An ordered key-value store with nested transactions.
///
/// Writes apply directly to `entries`, which always holds the view of the
/// innermost transaction. Each active transaction records how to undo its
/// changes, so the cost of reads does not depend on the nesting depth.
#[derive(Debug, Default)]
pub struct KvStore<C: Clock = SystemClock> {
    clock: C,
    /// May contain expired entries until they are overwritten or cleaned up.
    entries: BTreeMap<Arc<str>, StoredEntry>,
    /// Expiration timestamp and key of every entry in `entries` with a TTL.
    expiration_index: BTreeSet<(u64, Arc<str>)>,
    /// Undo logs of the active transactions, outermost first.
    undo_logs: Vec<UndoLog>,
}

#[derive(Debug)]
struct StoredEntry {
    value: Vec<u8>,
    metadata: EntryMetadata,
}

/// The entry, or absence, that each key changed by a transaction had when the
/// transaction began.
type UndoLog = HashMap<Arc<str>, Option<StoredEntry>>;

impl KvStore {
    pub fn new() -> Self {
        Self::default()
    }
}

impl<C: Clock> KvStore<C> {
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            entries: BTreeMap::new(),
            expiration_index: BTreeSet::new(),
            undo_logs: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    // Reads

    /// Returns the live entry, or `None` when the key is missing or expired.
    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        validate_key(key)?;

        let live_entry = self.find_live_entry(key, self.clock.now_ms());
        Ok(live_entry.map(|stored_entry| stored_entry.to_entry(key)))
    }

    /// Returns the live entries whose keys start with `prefix`, ordered by key.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.clock.now_ms();

        self.entries
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, stored_entry)| stored_entry.is_live(now_ms))
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, stored_entry)| stored_entry.to_entry(key))
            .collect()
    }

    /// Returns the number of live entries.
    pub fn len(&self) -> usize {
        let expired_count = self.expired_keys(self.clock.now_ms()).count();
        self.entries.len() - expired_count
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    // Writes

    /// Writes unconditionally, without a TTL.
    pub fn put(&mut self, key: &str, value: impl Into<Vec<u8>>) -> Result<EntryMetadata, KvError> {
        self.put_with(key, value, WriteOptions::default())
    }

    /// Writes when every precondition in `options` holds for the live entry.
    pub fn put_with(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<EntryMetadata, KvError> {
        validate_key(key)?;

        let value = value.into();
        let now_ms = self.clock.now_ms();
        let live_version = self.find_live_version(key, now_ms);

        if options.only_if_absent && live_version.is_some() {
            return Err(KvError::KeyAlreadyExists {
                key: key.to_owned(),
            });
        }
        if options.only_if_present && live_version.is_none() {
            return Err(KvError::KeyNotFound {
                key: key.to_owned(),
            });
        }
        if let Some(expected_version) = options.expected_version {
            validate_version(key, expected_version, live_version)?;
        }

        let metadata = EntryMetadata {
            version: live_version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };
        self.change_entry(Arc::from(key), Some(StoredEntry { value, metadata }));

        Ok(metadata)
    }

    /// Returns whether a live entry existed and was removed.
    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        validate_key(key)?;

        if self.find_live_version(key, self.clock.now_ms()).is_none() {
            return Ok(false);
        }

        self.change_entry(Arc::from(key), None);
        Ok(true)
    }

    /// Removes the live entry if it has the expected version, and fails otherwise.
    pub fn delete_if_version(&mut self, key: &str, expected_version: u64) -> Result<bool, KvError> {
        validate_key(key)?;

        let live_version = self.find_live_version(key, self.clock.now_ms());
        validate_version(key, expected_version, live_version)?;

        self.change_entry(Arc::from(key), None);
        Ok(true)
    }

    /// Removes the expired entries of the current scope and returns their count.
    ///
    /// Inside a transaction, the scope is the entries written by the innermost
    /// transaction, including those of its committed children.
    pub fn remove_expired(&mut self) -> usize {
        let innermost_undo_log = self.undo_logs.last();
        let removable_keys: Vec<Arc<str>> = self
            .expired_keys(self.clock.now_ms())
            .filter(|key| innermost_undo_log.is_none_or(|undo_log| undo_log.contains_key(*key)))
            .cloned()
            .collect();
        let removed_count = removable_keys.len();

        for key in removable_keys {
            self.change_entry(key, None);
        }

        removed_count
    }

    // Transactions

    pub fn begin_transaction(&mut self) {
        self.undo_logs.push(UndoLog::new());
    }

    /// Merges the innermost transaction into its parent, or makes it permanent
    /// when it is the outermost one.
    pub fn commit_transaction(&mut self) -> Result<(), KvError> {
        let mut committed_undo_log = self.undo_logs.pop().ok_or(KvError::NoActiveTransaction)?;

        let Some(parent_undo_log) = self.undo_logs.last_mut() else {
            return Ok(());
        };

        // The parent's records are older, so they win in both branches. Moving
        // the smaller log keeps repeated nested commits cheap.
        if parent_undo_log.len() < committed_undo_log.len() {
            mem::swap(parent_undo_log, &mut committed_undo_log);
            parent_undo_log.extend(committed_undo_log);
        } else {
            for (key, previous_entry) in committed_undo_log {
                parent_undo_log.entry(key).or_insert(previous_entry);
            }
        }

        Ok(())
    }

    /// Discards the changes of the innermost transaction.
    pub fn rollback_transaction(&mut self) -> Result<(), KvError> {
        let undo_log = self.undo_logs.pop().ok_or(KvError::NoActiveTransaction)?;

        for (key, previous_entry) in undo_log {
            self.replace_entry(key, previous_entry);
        }

        Ok(())
    }

    /// Returns the number of active transactions.
    pub fn transaction_depth(&self) -> usize {
        self.undo_logs.len()
    }

    // Internal state access

    fn find_live_entry(&self, key: &str, now_ms: u64) -> Option<&StoredEntry> {
        self.entries
            .get(key)
            .filter(|stored_entry| stored_entry.is_live(now_ms))
    }

    fn find_live_version(&self, key: &str, now_ms: u64) -> Option<u64> {
        self.find_live_entry(key, now_ms)
            .map(|stored_entry| stored_entry.metadata.version)
    }

    fn expired_keys(&self, now_ms: u64) -> impl Iterator<Item = &Arc<str>> {
        self.expiration_index
            .iter()
            .take_while(move |(expires_at_ms, _)| *expires_at_ms <= now_ms)
            .map(|(_, key)| key)
    }

    /// Replaces an entry and records its original state in the innermost
    /// transaction, if any.
    fn change_entry(&mut self, key: Arc<str>, new_entry: Option<StoredEntry>) {
        let previous_entry = self.replace_entry(Arc::clone(&key), new_entry);

        if let Some(undo_log) = self.undo_logs.last_mut() {
            undo_log.entry(key).or_insert(previous_entry);
        }
    }

    /// Replaces an entry, keeps the expiration index in sync, and returns the
    /// previous entry.
    fn replace_entry(
        &mut self,
        key: Arc<str>,
        new_entry: Option<StoredEntry>,
    ) -> Option<StoredEntry> {
        let new_expires_at_ms = new_entry
            .as_ref()
            .and_then(|stored_entry| stored_entry.metadata.expires_at_ms);
        let previous_entry = match new_entry {
            Some(stored_entry) => self.entries.insert(Arc::clone(&key), stored_entry),
            None => self.entries.remove(&key),
        };
        let previous_expires_at_ms = previous_entry
            .as_ref()
            .and_then(|stored_entry| stored_entry.metadata.expires_at_ms);

        if let Some(expires_at_ms) = previous_expires_at_ms {
            self.expiration_index
                .remove(&(expires_at_ms, Arc::clone(&key)));
        }
        if let Some(expires_at_ms) = new_expires_at_ms {
            self.expiration_index.insert((expires_at_ms, key));
        }

        previous_entry
    }
}

impl StoredEntry {
    fn is_live(&self, now_ms: u64) -> bool {
        self.metadata
            .expires_at_ms
            .is_none_or(|expires_at_ms| now_ms < expires_at_ms)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            metadata: self.metadata,
        }
    }
}

fn validate_key(key: &str) -> Result<(), KvError> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }

    Ok(())
}

fn validate_version(
    key: &str,
    expected_version: u64,
    live_version: Option<u64>,
) -> Result<(), KvError> {
    if live_version != Some(expected_version) {
        return Err(KvError::VersionMismatch {
            key: key.to_owned(),
            expected_version,
            actual_version: live_version,
        });
    }

    Ok(())
}
