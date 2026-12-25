use std::collections::btree_map::{BTreeMap, Entry};
use std::mem;
use std::sync::Arc;

use crate::record_table::Record;

/// For each key a transaction changed, the record it had when the transaction began
/// (`None` if it had no record).
#[derive(Debug, Default)]
pub(crate) struct UndoLog {
    original_records: BTreeMap<Arc<str>, Option<Record>>,
}

impl UndoLog {
    /// Remembers the record `key` had before a change. Only the first change of a key counts.
    pub(crate) fn remember(&mut self, key: Arc<str>, previous_record: Option<Record>) {
        if let Entry::Vacant(vacant) = self.original_records.entry(key) {
            vacant.insert(previous_record);
        }
    }

    pub(crate) fn contains(&self, key: &str) -> bool {
        self.original_records.contains_key(key)
    }

    /// Takes over the changes of a committed nested transaction.
    ///
    /// Where both changed a key, this log's record is older and wins. The smaller log is always
    /// moved into the larger one, so committing a small child into a large parent stays cheap,
    /// and so does the reverse.
    pub(crate) fn absorb_nested(&mut self, mut nested: UndoLog) {
        if nested.original_records.len() > self.original_records.len() {
            mem::swap(self, &mut nested);

            let older_records = nested.original_records;
            for (key, original_record) in older_records {
                self.original_records.insert(key, original_record);
            }
        } else {
            for (key, original_record) in nested.original_records {
                self.remember(key, original_record);
            }
        }
    }

    pub(crate) fn into_original_records(self) -> impl Iterator<Item = (Arc<str>, Option<Record>)> {
        self.original_records.into_iter()
    }
}
