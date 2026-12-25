use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::ops::Bound;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

/// In-memory key-value store with TTLs, per-key versions and nested transactions.
///
/// Writes always go straight to the current view. Each open transaction keeps an
/// undo log, so reads cost the same at any depth and a rollback replays the log.
pub struct KvStore<C: Clock> {
    clock: C,
    current_view: EntryTable,
    /// One undo log per open transaction, innermost last.
    undo_logs: Vec<UndoLog>,
}

/// Maps each key written in a transaction to its stored entry before the first
/// write, or `None` if the key was not stored.
type UndoLog = HashMap<String, Option<StoredEntry>>;

impl<C: Clock> KvStore<C> {
    /// Creates an empty store that reads time from `clock`.
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            current_view: EntryTable::default(),
            undo_logs: Vec::new(),
        }
    }

    /// Returns the injected clock.
    pub fn clock(&self) -> &C {
        &self.clock
    }

    // --- Reads ---

    /// Returns the live entry for `key`, if any.
    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let live_entry = self.current_view.get_live(key, now_ms);

        Ok(live_entry.map(|stored| stored.to_entry(key)))
    }

    /// Returns up to `limit` live entries whose key starts with `prefix`, ordered by key.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.clock.now_ms();

        self.current_view
            .iter_from(prefix)
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, stored)| stored.is_live(now_ms))
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, stored)| stored.to_entry(key))
            .collect()
    }

    /// Returns the number of live keys.
    pub fn len(&self) -> usize {
        self.current_view.count_live(self.clock.now_ms())
    }

    /// Returns whether there are no live keys.
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    // --- Writes ---

    /// Writes `value` under `key` if every condition in `options` holds.
    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        validate_key(&key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self.current_view.live_version(&key, now_ms);
        check_set_conditions(&key, live_version, &options)?;

        let meta = EntryMeta {
            version: live_version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };
        let stored = StoredEntry {
            value,
            meta: meta.clone(),
        };
        self.write(&key, Some(stored));

        Ok(meta)
    }

    /// Deletes `key`, returning whether a live entry was removed.
    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        if self.current_view.get_live(key, now_ms).is_none() {
            return Ok(false);
        }

        self.write(key, None);
        Ok(true)
    }

    /// Deletes `key` if its live version equals `expected_version`.
    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self.current_view.live_version(key, now_ms);
        check_version(key, live_version, expected_version)?;

        self.write(key, None);
        Ok(true)
    }

    /// Removes expired entries and returns how many were removed.
    ///
    /// Inside a transaction, only entries written by the innermost one are removed.
    /// The keys stay absent, so outer entries they shadowed do not reappear.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        let Some(undo_log) = self.undo_logs.last() else {
            return self.current_view.remove_all_expired(now_ms);
        };

        // The undo log already covers these keys, so a rollback still restores them.
        let mut removed_count = 0;
        for key in undo_log.keys() {
            if self.current_view.is_expired(key, now_ms) {
                self.current_view.replace(key, None);
                removed_count += 1;
            }
        }
        removed_count
    }

    // --- Transactions ---

    /// Opens a transaction nested in the current one, if any.
    pub fn begin(&mut self) {
        self.undo_logs.push(UndoLog::new());
    }

    /// Merges the innermost transaction into its parent, or into the base store.
    pub fn commit(&mut self) -> Result<(), StoreError> {
        let committed_log = self
            .undo_logs
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        // The parent's own records are older, so they win over the committed ones.
        if let Some(parent_log) = self.undo_logs.last_mut() {
            for (key, previous) in committed_log {
                parent_log.entry(key).or_insert(previous);
            }
        }
        Ok(())
    }

    /// Discards every change made by the innermost transaction.
    pub fn rollback(&mut self) -> Result<(), StoreError> {
        let undo_log = self
            .undo_logs
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        for (key, previous) in undo_log {
            self.current_view.replace(&key, previous);
        }
        Ok(())
    }

    /// Returns the number of open transactions.
    pub fn tx_depth(&self) -> usize {
        self.undo_logs.len()
    }

    /// Stores or removes `key`, recording its previous state in the innermost transaction.
    fn write(&mut self, key: &str, replacement: Option<StoredEntry>) {
        let previous = self.current_view.replace(key, replacement);

        if let Some(undo_log) = self.undo_logs.last_mut() {
            if !undo_log.contains_key(key) {
                undo_log.insert(key.to_owned(), previous);
            }
        }
    }
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }
    Ok(())
}

fn check_set_conditions(
    key: &str,
    live_version: Option<u64>,
    options: &SetOptions,
) -> Result<(), StoreError> {
    if options.only_if_absent && live_version.is_some() {
        return Err(StoreError::KeyAlreadyExists {
            key: key.to_owned(),
        });
    }

    if options.only_if_present && live_version.is_none() {
        return Err(StoreError::KeyNotFound {
            key: key.to_owned(),
        });
    }

    if let Some(expected_version) = options.expected_version {
        check_version(key, live_version, expected_version)?;
    }
    Ok(())
}

fn check_version(
    key: &str,
    live_version: Option<u64>,
    expected_version: u64,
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

struct StoredEntry {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl StoredEntry {
    fn is_live(&self, now_ms: u64) -> bool {
        self.meta
            .expires_at_ms
            .map_or(true, |expires_at_ms| now_ms < expires_at_ms)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

/// Ordered entries plus an expiration index, so counting and purging only visit
/// expired entries rather than the whole table.
#[derive(Default)]
struct EntryTable {
    entries: BTreeMap<String, StoredEntry>,
    /// `(expires_at_ms, key)` for every stored entry that has a TTL.
    expirations: BTreeSet<(u64, String)>,
}

impl EntryTable {
    fn get_live(&self, key: &str, now_ms: u64) -> Option<&StoredEntry> {
        self.entries
            .get(key)
            .filter(|stored| stored.is_live(now_ms))
    }

    fn live_version(&self, key: &str, now_ms: u64) -> Option<u64> {
        self.get_live(key, now_ms).map(|stored| stored.meta.version)
    }

    /// Returns whether `key` is stored but no longer live.
    fn is_expired(&self, key: &str, now_ms: u64) -> bool {
        self.entries
            .get(key)
            .is_some_and(|stored| !stored.is_live(now_ms))
    }

    /// Iterates over stored entries in key order, starting at `first_key`.
    fn iter_from<'a>(
        &'a self,
        first_key: &str,
    ) -> impl Iterator<Item = (&'a String, &'a StoredEntry)> {
        self.entries
            .range::<str, _>((Bound::Included(first_key), Bound::Unbounded))
    }

    fn count_live(&self, now_ms: u64) -> usize {
        let expired_count = self
            .expirations
            .iter()
            .take_while(|(expires_at_ms, _)| *expires_at_ms <= now_ms)
            .count();

        self.entries.len() - expired_count
    }

    /// Stores `replacement` under `key`, or removes the key if it is `None`.
    /// Returns the entry stored before.
    fn replace(&mut self, key: &str, replacement: Option<StoredEntry>) -> Option<StoredEntry> {
        let new_expiration = replacement
            .as_ref()
            .and_then(|stored| stored.meta.expires_at_ms);

        let previous = match replacement {
            Some(stored) => self.entries.insert(key.to_owned(), stored),
            None => self.entries.remove(key),
        };
        let old_expiration = previous
            .as_ref()
            .and_then(|stored| stored.meta.expires_at_ms);

        // Keep the expiration index in step with the entries.
        if let Some(expires_at_ms) = old_expiration {
            self.expirations.remove(&(expires_at_ms, key.to_owned()));
        }
        if let Some(expires_at_ms) = new_expiration {
            self.expirations.insert((expires_at_ms, key.to_owned()));
        }

        previous
    }

    fn remove_all_expired(&mut self, now_ms: u64) -> usize {
        let mut removed_count = 0;

        while let Some((expires_at_ms, key)) = self.expirations.pop_first() {
            if expires_at_ms > now_ms {
                self.expirations.insert((expires_at_ms, key));
                break;
            }

            self.entries.remove(&key);
            removed_count += 1;
        }

        removed_count
    }
}
