use std::collections::BTreeMap;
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

/// An uncommitted change to one key.
#[derive(Debug)]
enum Change {
    Write(StoredEntry),
    /// Tombstone: hides the key in every outer layer.
    Delete,
}

impl Change {
    fn written_entry(&self) -> Option<&StoredEntry> {
        match self {
            Self::Write(entry) => Some(entry),
            Self::Delete => None,
        }
    }
}

type TransactionLayer = BTreeMap<String, Change>;

/// In-memory key-value store with TTLs, per-key versions and nested transactions.
pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, StoredEntry>,
    /// Active transactions, outermost first.
    transactions: Vec<TransactionLayer>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            base: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;

        let live_entry = self.find_live_entry(key, self.clock.now_ms());
        Ok(live_entry.map(|entry| entry.to_entry(key)))
    }

    /// Writes `value` if every precondition in `options` holds; otherwise changes nothing.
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

        // Check the preconditions in the order the specification fixes.
        if options.only_if_absent && live_version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && live_version.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected_version) = options.expected_version {
            check_version(&key, expected_version, live_version)?;
        }

        // Store the new entry in the innermost layer.
        let meta = EntryMeta {
            version: live_version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };
        let new_entry = StoredEntry {
            value,
            meta: meta.clone(),
        };
        match self.transactions.last_mut() {
            Some(layer) => {
                layer.insert(key, Change::Write(new_entry));
            }
            None => {
                self.base.insert(key, new_entry);
            }
        }

        Ok(meta)
    }

    /// Returns whether a live key was deleted.
    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

        if self.find_live_entry(key, self.clock.now_ms()).is_none() {
            return Ok(false);
        }

        self.remove_from_view(key);
        Ok(true)
    }

    /// Deletes a live key only when its version is `expected_version`.
    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;

        let live_version = self.find_live_version(key, self.clock.now_ms());
        check_version(key, expected_version, live_version)?;

        self.remove_from_view(key);
        Ok(true)
    }

    /// Returns live entries whose key starts with `prefix`, ordered by key.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.collect_live_entries(prefix)
            .into_iter()
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, entry)| entry.to_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.collect_live_entries("").len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Drops expired entries from the innermost layer only, and returns how many were dropped.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        let Some(layer) = self.transactions.last_mut() else {
            let count_before = self.base.len();
            self.base.retain(|_, entry| entry.is_live(now_ms));
            return count_before - self.base.len();
        };

        let mut purged_count = 0;
        for change in layer.values_mut() {
            let is_expired = change
                .written_entry()
                .is_some_and(|entry| !entry.is_live(now_ms));

            if is_expired {
                // Leave a tombstone, or the outer entry this write replaced would reappear.
                *change = Change::Delete;
                purged_count += 1;
            }
        }
        purged_count
    }

    pub fn begin(&mut self) {
        self.transactions.push(TransactionLayer::new());
    }

    /// Merges the innermost transaction into its parent, or into the base store if it has none.
    pub fn commit(&mut self) -> Result<(), StoreError> {
        let committed_layer = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        if let Some(parent_layer) = self.transactions.last_mut() {
            parent_layer.extend(committed_layer);
            return Ok(());
        }

        for (key, change) in committed_layer {
            match change {
                Change::Write(entry) => {
                    self.base.insert(key, entry);
                }
                Change::Delete => {
                    self.base.remove(&key);
                }
            }
        }
        Ok(())
    }

    /// Discards the innermost transaction.
    pub fn rollback(&mut self) -> Result<(), StoreError> {
        self.transactions
            .pop()
            .map(|_| ())
            .ok_or(StoreError::NoActiveTransaction)
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }

    /// Resolves `key` from the innermost layer outward, treating an expired entry as absent.
    fn find_live_entry(&self, key: &str, now_ms: u64) -> Option<&StoredEntry> {
        let innermost_change = self
            .transactions
            .iter()
            .rev()
            .find_map(|layer| layer.get(key));

        let visible_entry = match innermost_change {
            Some(change) => change.written_entry(),
            None => self.base.get(key),
        };
        visible_entry.filter(|entry| entry.is_live(now_ms))
    }

    fn find_live_version(&self, key: &str, now_ms: u64) -> Option<u64> {
        self.find_live_entry(key, now_ms)
            .map(|entry| entry.meta.version)
    }

    fn collect_live_entries(&self, prefix: &str) -> BTreeMap<&str, &StoredEntry> {
        let mut visible_entries: BTreeMap<&str, &StoredEntry> =
            iterate_prefix(&self.base, prefix).collect();

        // Apply the layers outermost first, so that inner changes win.
        for layer in &self.transactions {
            for (key, change) in iterate_prefix(layer, prefix) {
                match change {
                    Change::Write(entry) => {
                        visible_entries.insert(key, entry);
                    }
                    Change::Delete => {
                        visible_entries.remove(key);
                    }
                }
            }
        }

        // Expiry is checked last: an expired inner write still hides the outer entry.
        let now_ms = self.clock.now_ms();
        visible_entries.retain(|_, entry| entry.is_live(now_ms));
        visible_entries
    }

    fn remove_from_view(&mut self, key: &str) {
        match self.transactions.last_mut() {
            Some(layer) => {
                layer.insert(key.to_owned(), Change::Delete);
            }
            None => {
                self.base.remove(key);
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

fn check_version(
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

/// Iterates over the keys starting with `prefix`, in order, without visiting the rest of the map.
fn iterate_prefix<'map, 'prefix, V>(
    map: &'map BTreeMap<String, V>,
    prefix: &'prefix str,
) -> impl Iterator<Item = (&'map str, &'map V)> + use<'map, 'prefix, V> {
    map.range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
        .map(|(key, stored)| (key.as_str(), stored))
        .take_while(move |(key, _)| key.starts_with(prefix))
}
