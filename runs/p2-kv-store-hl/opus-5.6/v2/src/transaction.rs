use std::collections::HashMap;
use std::sync::Arc;

use crate::entry_table::{EntryTable, StoredEntry};

/// Undo log of one transaction.
///
/// Changes are applied to the entry table right away. For each key changed in
/// this transaction, the log keeps the entry from before the transaction began,
/// or `None` if there was none.
#[derive(Debug, Default)]
pub(crate) struct Transaction {
    original_entries: HashMap<Arc<str>, Option<StoredEntry>>,
}

impl Transaction {
    /// Records what a change replaced; only the first change to a key counts.
    pub(crate) fn record_change(&mut self, key: Arc<str>, replaced_entry: Option<StoredEntry>) {
        self.original_entries.entry(key).or_insert(replaced_entry);
    }

    /// Removes expired entries written by this transaction and returns how many
    /// there were. Their originals stay in the log, so rollback restores them.
    pub(crate) fn remove_expired_writes(&self, table: &mut EntryTable, now_millis: u64) -> usize {
        self.original_entries
            .keys()
            .filter(|key| table.remove_if_expired(key, now_millis))
            .count()
    }

    /// Absorbs a committed nested transaction.
    ///
    /// Moves the smaller log into the larger one, so committing through many
    /// levels does not move a large log at each level. Where both logs have a
    /// key, this transaction's original is the older one and wins.
    pub(crate) fn absorb(&mut self, mut nested: Transaction) {
        if nested.original_entries.len() > self.original_entries.len() {
            std::mem::swap(self, &mut nested);
            let older_originals = nested.original_entries;
            self.original_entries.extend(older_originals);
        } else {
            for (key, original_entry) in nested.original_entries {
                self.record_change(key, original_entry);
            }
        }
    }

    /// Restores every changed key to its original entry.
    pub(crate) fn undo(self, table: &mut EntryTable) {
        for (key, original_entry) in self.original_entries {
            match original_entry {
                Some(entry) => {
                    table.insert(key, entry);
                }
                None => {
                    table.remove(&key);
                }
            }
        }
    }
}
