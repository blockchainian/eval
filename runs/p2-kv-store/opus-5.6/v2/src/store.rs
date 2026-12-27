use std::collections::{BTreeMap, BTreeSet};
use std::ops::Bound;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

/// In-memory key-value store with TTL expiration, versioning and nested transactions.
///
/// `entries_by_key` always holds the view of the innermost transaction. Each transaction
/// layer records what its writes replaced, so reads never walk the layers, commit only
/// merges undo records, and rollback restores them.
pub struct KvStore<C: Clock> {
    clock: C,
    entries_by_key: BTreeMap<String, StoredEntry>,
    /// `(expires_at_ms, key)` of every entry in `entries_by_key` that has an expiration.
    expiration_index: BTreeSet<(u64, String)>,
    /// Active transactions, outermost first.
    transaction_layers: Vec<UndoLayer>,
}

/// The state each key written in a transaction had when that transaction began;
/// `None` means the key was not stored.
type UndoLayer = BTreeMap<String, Option<StoredEntry>>;

struct StoredEntry {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            entries_by_key: BTreeMap::new(),
            expiration_index: BTreeSet::new(),
            transaction_layers: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;

        let live_entry = self.find_live_entry(key, self.clock.now_ms());
        Ok(live_entry.map(|stored_entry| stored_entry.to_entry(key)))
    }

    /// Writes `key` if every precondition in `options` holds for its live state.
    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        validate_key(&key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self.find_live_version(&key, now_ms);

        if options.only_if_absent && live_version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && live_version.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected_version) = options.expected_version {
            validate_version(&key, expected_version, live_version)?;
        }

        let meta = EntryMeta {
            version: live_version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };
        let stored_entry = StoredEntry {
            value,
            meta: meta.clone(),
        };
        self.write_entry(key, Some(stored_entry));

        Ok(meta)
    }

    /// Returns whether a live entry was removed.
    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

        let is_live = self.find_live_entry(key, self.clock.now_ms()).is_some();
        if is_live {
            self.write_entry(key.to_owned(), None);
        }

        Ok(is_live)
    }

    /// Removes `key` if its live version equals `expected_version`; never returns `Ok(false)`.
    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;

        let live_version = self.find_live_version(key, self.clock.now_ms());
        validate_version(key, expected_version, live_version)?;
        self.write_entry(key.to_owned(), None);

        Ok(true)
    }

    /// Returns up to `limit` live entries whose key starts with `prefix`, ordered by key.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.clock.now_ms();

        self.entries_by_key
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, stored_entry)| !stored_entry.is_expired(now_ms))
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, stored_entry)| stored_entry.to_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();
        let expired_count = self
            .expiration_index
            .iter()
            .take_while(|(expires_at_ms, _)| *expires_at_ms <= now_ms)
            .count();

        self.entries_by_key.len() - expired_count
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Removes expired entries written by the innermost transaction, or all expired entries
    /// when no transaction is active, and returns how many were removed.
    ///
    /// Purging inside a transaction never re-exposes an outer value that the expired entry
    /// replaced.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        let expired_keys: Vec<String> = match self.transaction_layers.last() {
            Some(undo_layer) => undo_layer
                .keys()
                .filter(|key| {
                    self.entries_by_key
                        .get(*key)
                        .is_some_and(|stored_entry| stored_entry.is_expired(now_ms))
                })
                .cloned()
                .collect(),
            None => self
                .expiration_index
                .iter()
                .take_while(|(expires_at_ms, _)| *expires_at_ms <= now_ms)
                .map(|(_, key)| key.clone())
                .collect(),
        };

        let purged_count = expired_keys.len();
        for key in expired_keys {
            self.write_entry(key, None);
        }

        purged_count
    }

    pub fn begin(&mut self) {
        self.transaction_layers.push(UndoLayer::new());
    }

    /// Merges the innermost transaction into its parent, or into the base store.
    pub fn commit(&mut self) -> Result<(), StoreError> {
        let committed_layer = self.pop_transaction_layer()?;

        if let Some(parent_layer) = self.transaction_layers.last_mut() {
            for (key, previous_entry) in committed_layer {
                // The parent's own record is older, so it wins.
                parent_layer.entry(key).or_insert(previous_entry);
            }
        }

        Ok(())
    }

    /// Discards every write of the innermost transaction.
    pub fn rollback(&mut self) -> Result<(), StoreError> {
        let discarded_layer = self.pop_transaction_layer()?;

        for (key, previous_entry) in discarded_layer {
            self.replace_entry(&key, previous_entry);
        }

        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.transaction_layers.len()
    }

    fn find_live_entry(&self, key: &str, now_ms: u64) -> Option<&StoredEntry> {
        self.entries_by_key
            .get(key)
            .filter(|stored_entry| !stored_entry.is_expired(now_ms))
    }

    fn find_live_version(&self, key: &str, now_ms: u64) -> Option<u64> {
        self.find_live_entry(key, now_ms)
            .map(|stored_entry| stored_entry.meta.version)
    }

    fn pop_transaction_layer(&mut self) -> Result<UndoLayer, StoreError> {
        self.transaction_layers
            .pop()
            .ok_or(StoreError::NoActiveTransaction)
    }

    /// Stores `new_entry`, or removes the key when `None`, recording the replaced state in
    /// the innermost transaction.
    fn write_entry(&mut self, key: String, new_entry: Option<StoredEntry>) {
        let previous_entry = self.replace_entry(&key, new_entry);

        if let Some(undo_layer) = self.transaction_layers.last_mut() {
            // Only the first write to a key sees its state from before the transaction.
            undo_layer.entry(key).or_insert(previous_entry);
        }
    }

    /// Swaps the stored state of `key`, keeping `expiration_index` in sync.
    fn replace_entry(&mut self, key: &str, new_entry: Option<StoredEntry>) -> Option<StoredEntry> {
        let new_expiration = new_entry
            .as_ref()
            .and_then(|stored_entry| stored_entry.meta.expires_at_ms);

        let previous_entry = match new_entry {
            Some(stored_entry) => self.entries_by_key.insert(key.to_owned(), stored_entry),
            None => self.entries_by_key.remove(key),
        };
        let previous_expiration = previous_entry
            .as_ref()
            .and_then(|stored_entry| stored_entry.meta.expires_at_ms);

        if let Some(expires_at_ms) = previous_expiration {
            self.expiration_index
                .remove(&(expires_at_ms, key.to_owned()));
        }
        if let Some(expires_at_ms) = new_expiration {
            self.expiration_index
                .insert((expires_at_ms, key.to_owned()));
        }

        previous_entry
    }
}

impl StoredEntry {
    fn is_expired(&self, now_ms: u64) -> bool {
        self.meta
            .expires_at_ms
            .is_some_and(|expires_at_ms| now_ms >= expires_at_ms)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }

    Ok(())
}

fn validate_version(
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
