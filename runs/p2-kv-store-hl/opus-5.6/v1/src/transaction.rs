use std::collections::HashMap;
use std::mem;
use std::sync::Arc;

use crate::entry::Entry;
use crate::entry_table::EntryTable;

/// The undo log of one transaction.
///
/// Changes are applied to the entry table right away, so the log only keeps
/// what each changed key held when the transaction began: `None` if nothing.
#[derive(Debug, Default)]
pub(crate) struct Transaction {
    original_entries: HashMap<Arc<str>, Option<Entry>>,
}

impl Transaction {
    /// Remembers what the key held before its first change in this transaction.
    pub(crate) fn record_change(&mut self, key: Arc<str>, previous_entry: Option<Entry>) {
        self.original_entries.entry(key).or_insert(previous_entry);
    }

    pub(crate) fn changed_keys(&self) -> impl Iterator<Item = &Arc<str>> {
        self.original_entries.keys()
    }

    /// Absorbs a committed nested transaction, keeping this transaction's older originals.
    pub(crate) fn merge_nested(&mut self, mut nested: Transaction) {
        // Moving the smaller log into the larger keeps repeated nested commits cheap.
        if self.original_entries.len() >= nested.original_entries.len() {
            for (key, original_entry) in nested.original_entries {
                self.record_change(key, original_entry);
            }
        } else {
            mem::swap(&mut self.original_entries, &mut nested.original_entries);
            self.original_entries.extend(nested.original_entries);
        }
    }

    /// Puts every changed key back to what it held when the transaction began.
    pub(crate) fn undo(self, table: &mut EntryTable) {
        for (key, original_entry) in self.original_entries {
            match original_entry {
                Some(entry) => table.insert(entry),
                None => table.remove(&key),
            };
        }
    }
}
