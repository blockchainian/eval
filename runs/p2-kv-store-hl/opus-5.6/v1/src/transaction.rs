use std::collections::BTreeMap;

use crate::entry::StoredEntry;

/// An uncommitted change to one key.
#[derive(Debug)]
pub(crate) enum Change {
    Put(StoredEntry),
    /// Hides the key's entry in every enclosing scope.
    Delete,
}

impl Change {
    /// Returns the entry this change leaves behind, or `None` for a delete.
    pub(crate) fn stored_entry(&self) -> Option<&StoredEntry> {
        match self {
            Self::Put(stored_entry) => Some(stored_entry),
            Self::Delete => None,
        }
    }
}

/// Uncommitted changes of one transaction, keyed by entry key.
#[derive(Debug, Default)]
pub(crate) struct Transaction {
    pub(crate) changes: BTreeMap<String, Change>,
}

impl Transaction {
    /// Turns expired puts into deletes, so the entries they shadow stay hidden,
    /// and returns how many were turned.
    pub(crate) fn remove_expired(&mut self, now_ms: u64) -> usize {
        let mut removed_count = 0;

        for change in self.changes.values_mut() {
            let is_expired_put = match change {
                Change::Put(stored_entry) => !stored_entry.is_live_at(now_ms),
                Change::Delete => false,
            };

            if is_expired_put {
                *change = Change::Delete;
                removed_count += 1;
            }
        }

        removed_count
    }
}
