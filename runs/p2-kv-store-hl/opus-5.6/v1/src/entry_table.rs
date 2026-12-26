use std::collections::{BTreeMap, BTreeSet};
use std::ops::Bound;
use std::sync::Arc;

use crate::entry::Entry;

/// Entries ordered by key, with an index ordered by expiration.
///
/// The index lets counting and cleanup visit only expired entries. Expired
/// entries stay in the table until they are replaced or removed.
#[derive(Debug, Default)]
pub(crate) struct EntryTable {
    entries: BTreeMap<Arc<str>, Entry>,
    expirations: BTreeSet<(u64, Arc<str>)>,
}

impl EntryTable {
    pub(crate) fn get_live(&self, key: &str, now_millis: u64) -> Option<&Entry> {
        self.entries
            .get(key)
            .filter(|entry| !entry.is_expired(now_millis))
    }

    pub(crate) fn has_expired(&self, key: &str, now_millis: u64) -> bool {
        self.entries
            .get(key)
            .is_some_and(|entry| entry.is_expired(now_millis))
    }

    /// Returns, in key order, up to `limit` live entries whose keys start with `prefix`.
    pub(crate) fn scan_live(&self, prefix: &str, limit: usize, now_millis: u64) -> Vec<&Entry> {
        self.entries
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            .map(|(_, entry)| entry)
            .take_while(|entry| entry.key().starts_with(prefix))
            .filter(|entry| !entry.is_expired(now_millis))
            .take(limit)
            .collect()
    }

    pub(crate) fn count_live(&self, now_millis: u64) -> usize {
        self.entries.len() - self.iter_expired_keys(now_millis).count()
    }

    pub(crate) fn has_live(&self, now_millis: u64) -> bool {
        let has_entry_without_expiration = self.entries.len() > self.expirations.len();
        let has_unexpired_entry = self
            .expirations
            .last()
            .is_some_and(|(expires_at_millis, _)| *expires_at_millis > now_millis);

        has_entry_without_expiration || has_unexpired_entry
    }

    pub(crate) fn iter_expired_keys(&self, now_millis: u64) -> impl Iterator<Item = &Arc<str>> {
        self.expirations
            .iter()
            .take_while(move |(expires_at_millis, _)| *expires_at_millis <= now_millis)
            .map(|(_, key)| key)
    }

    /// Stores the entry under its key and returns the entry it replaced, expired or not.
    pub(crate) fn insert(&mut self, entry: Entry) -> Option<Entry> {
        let replaced_entry = self.remove(&entry.key);

        if let Some(expires_at_millis) = entry.expires_at_millis() {
            self.expirations
                .insert((expires_at_millis, Arc::clone(&entry.key)));
        }
        self.entries.insert(Arc::clone(&entry.key), entry);

        replaced_entry
    }

    /// Removes and returns the key's entry, expired or not.
    pub(crate) fn remove(&mut self, key: &str) -> Option<Entry> {
        let removed_entry = self.entries.remove(key)?;

        if let Some(expires_at_millis) = removed_entry.expires_at_millis() {
            self.expirations
                .remove(&(expires_at_millis, Arc::clone(&removed_entry.key)));
        }

        Some(removed_entry)
    }
}
