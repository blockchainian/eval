use std::collections::BTreeMap;
use std::iter::Peekable;
use std::ops::Bound;

use crate::entry::StoredEntry;
use crate::transaction::Transaction;

/// One scope's records in key order; `None` marks a key deleted in that scope.
type ScopeRecords<'a> = Box<dyn Iterator<Item = (&'a str, Option<&'a StoredEntry>)> + 'a>;

/// Lazily merges the committed entries and all active transactions into the
/// live entries visible from the innermost scope, in key order.
pub(crate) struct LiveEntries<'a> {
    /// Ordered from the outermost scope to the innermost.
    scopes: Vec<Peekable<ScopeRecords<'a>>>,
    now_ms: u64,
}

impl<'a> LiveEntries<'a> {
    pub(crate) fn with_prefix(
        committed: &'a BTreeMap<String, StoredEntry>,
        transactions: &'a [Transaction],
        prefix: &'a str,
        now_ms: u64,
    ) -> Self {
        let committed_records: ScopeRecords<'a> = Box::new(
            range_with_prefix(committed, prefix)
                .map(|(key, stored_entry)| (key, Some(stored_entry))),
        );
        let mut scopes = vec![committed_records.peekable()];

        for transaction in transactions {
            let transaction_records: ScopeRecords<'a> = Box::new(
                range_with_prefix(&transaction.changes, prefix)
                    .map(|(key, change)| (key, change.stored_entry())),
            );
            scopes.push(transaction_records.peekable());
        }

        Self { scopes, now_ms }
    }

    fn peek_smallest_key(&mut self) -> Option<&'a str> {
        self.scopes
            .iter_mut()
            .filter_map(|scope| scope.peek().map(|(key, _)| *key))
            .min()
    }

    /// Consumes `key` from every scope and returns the innermost scope's record.
    fn take_innermost_record(&mut self, key: &str) -> Option<&'a StoredEntry> {
        let mut innermost_record = None;

        for scope in &mut self.scopes {
            if let Some((_, record)) = scope.next_if(|(scope_key, _)| *scope_key == key) {
                innermost_record = record;
            }
        }

        innermost_record
    }
}

impl<'a> Iterator for LiveEntries<'a> {
    type Item = (&'a str, &'a StoredEntry);

    fn next(&mut self) -> Option<Self::Item> {
        while let Some(key) = self.peek_smallest_key() {
            if let Some(stored_entry) = self.take_innermost_record(key) {
                if stored_entry.is_live_at(self.now_ms) {
                    return Some((key, stored_entry));
                }
            }
        }

        None
    }
}

fn range_with_prefix<'a, Record>(
    records: &'a BTreeMap<String, Record>,
    prefix: &'a str,
) -> impl Iterator<Item = (&'a str, &'a Record)> + 'a {
    records
        .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
        .map(|(key, record)| (key.as_str(), record))
        .take_while(move |(key, _)| key.starts_with(prefix))
}
