use std::collections::{BTreeMap, BTreeSet};
use std::ops::Bound;
use std::sync::Arc;

/// Entry contents as stored; the key lives in the table.
#[derive(Debug)]
pub(crate) struct StoredEntry {
    pub(crate) value: Vec<u8>,
    pub(crate) version: u64,
    pub(crate) expires_at_millis: Option<u64>,
}

impl StoredEntry {
    fn is_live(&self, now_millis: u64) -> bool {
        match self.expires_at_millis {
            Some(expires_at_millis) => now_millis < expires_at_millis,
            None => true,
        }
    }
}

/// Entries ordered by key, plus an index ordered by expiration time.
///
/// The index holds exactly the entries that have an expiration, so counting
/// and cleanup never have to visit entries that are still live.
#[derive(Debug, Default)]
pub(crate) struct EntryTable {
    entries: BTreeMap<Arc<str>, StoredEntry>,
    expirations: BTreeSet<(u64, Arc<str>)>,
}

impl EntryTable {
    pub(crate) fn get_live(&self, key: &str, now_millis: u64) -> Option<&StoredEntry> {
        self.entries
            .get(key)
            .filter(|entry| entry.is_live(now_millis))
    }

    /// Iterates live entries whose keys start with `prefix`, in key order.
    pub(crate) fn iter_live_with_prefix<'a>(
        &'a self,
        prefix: &'a str,
        now_millis: u64,
    ) -> impl Iterator<Item = (&'a str, &'a StoredEntry)> {
        self.entries
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            .map(|(key, entry)| (key.as_ref(), entry))
            .take_while(move |(key, _)| key.starts_with(prefix))
            .filter(move |(_, entry)| entry.is_live(now_millis))
    }

    pub(crate) fn count_live(&self, now_millis: u64) -> usize {
        let expired_count = self
            .expirations
            .iter()
            .take_while(|(expires_at_millis, _)| *expires_at_millis <= now_millis)
            .count();

        self.entries.len() - expired_count
    }

    pub(crate) fn has_live(&self, now_millis: u64) -> bool {
        let has_entry_without_expiration = self.entries.len() > self.expirations.len();

        let has_unexpired_entry = self
            .expirations
            .last()
            .is_some_and(|(latest_expiration, _)| *latest_expiration > now_millis);

        has_entry_without_expiration || has_unexpired_entry
    }

    /// Stores `entry` and returns what it replaced, expired or not.
    pub(crate) fn insert(&mut self, key: Arc<str>, entry: StoredEntry) -> Option<StoredEntry> {
        let replaced_entry = self.remove(&key);

        if let Some(expires_at_millis) = entry.expires_at_millis {
            self.expirations.insert((expires_at_millis, key.clone()));
        }
        self.entries.insert(key, entry);

        replaced_entry
    }

    /// Removes the entry, expired or not, and returns it.
    pub(crate) fn remove(&mut self, key: &Arc<str>) -> Option<StoredEntry> {
        let removed_entry = self.entries.remove(key)?;

        if let Some(expires_at_millis) = removed_entry.expires_at_millis {
            self.expirations.remove(&(expires_at_millis, key.clone()));
        }

        Some(removed_entry)
    }

    /// Removes the entry only if it has expired, and reports whether it did.
    pub(crate) fn remove_if_expired(&mut self, key: &Arc<str>, now_millis: u64) -> bool {
        let is_expired = self
            .entries
            .get(key)
            .is_some_and(|entry| !entry.is_live(now_millis));

        if is_expired {
            self.remove(key);
        }

        is_expired
    }

    /// Removes every expired entry and returns how many there were.
    pub(crate) fn remove_all_expired(&mut self, now_millis: u64) -> usize {
        let mut removed_count = 0;

        while let Some((expires_at_millis, _)) = self.expirations.first() {
            if *expires_at_millis > now_millis {
                break;
            }

            if let Some((_, expired_key)) = self.expirations.pop_first() {
                self.entries.remove(&expired_key);
                removed_count += 1;
            }
        }

        removed_count
    }
}
