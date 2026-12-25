use std::collections::{BTreeMap, BTreeSet};
use std::ops::Bound;
use std::sync::Arc;

/// Stored state of one key. It may already be expired.
#[derive(Debug)]
pub(crate) struct Record {
    pub(crate) value: Vec<u8>,
    pub(crate) version: u64,
    pub(crate) expires_at_ms: Option<u64>,
}

impl Record {
    fn is_live(&self, now_ms: u64) -> bool {
        match self.expires_at_ms {
            Some(expires_at_ms) => now_ms < expires_at_ms,
            None => true,
        }
    }
}

/// Records ordered by key, with an index by expiration time.
///
/// The index lets counting and cleanup visit only expired records instead of the whole table.
#[derive(Debug, Default)]
pub(crate) struct RecordTable {
    records: BTreeMap<Arc<str>, Record>,
    expirations: BTreeSet<(u64, Arc<str>)>,
}

impl RecordTable {
    /// Sets the record of `key`, or removes it when `record` is `None`.
    /// Returns the record it had before.
    pub(crate) fn replace(&mut self, key: Arc<str>, record: Option<Record>) -> Option<Record> {
        let new_expiration = record.as_ref().and_then(|record| record.expires_at_ms);

        let previous_record = match record {
            Some(record) => self.records.insert(Arc::clone(&key), record),
            None => self.records.remove(&key),
        };
        let previous_expiration = previous_record
            .as_ref()
            .and_then(|record| record.expires_at_ms);

        // Keep the expiration index in step with the records.
        if let Some(expires_at_ms) = previous_expiration {
            self.expirations.remove(&(expires_at_ms, Arc::clone(&key)));
        }
        if let Some(expires_at_ms) = new_expiration {
            self.expirations.insert((expires_at_ms, key));
        }

        previous_record
    }

    pub(crate) fn get_live(&self, key: &str, now_ms: u64) -> Option<&Record> {
        self.records
            .get(key)
            .filter(|record| record.is_live(now_ms))
    }

    /// Iterates over live records whose key starts with `prefix`, in key order.
    pub(crate) fn iter_live_with_prefix<'a>(
        &'a self,
        prefix: &'a str,
        now_ms: u64,
    ) -> impl Iterator<Item = (&'a str, &'a Record)> {
        let from_prefix = (Bound::Included(prefix), Bound::Unbounded);

        self.records
            .range::<str, _>(from_prefix)
            .map(|(key, record)| (key.as_ref(), record))
            .take_while(move |(key, _)| key.starts_with(prefix))
            .filter(move |(_, record)| record.is_live(now_ms))
    }

    pub(crate) fn iter_expired_keys(&self, now_ms: u64) -> impl Iterator<Item = &Arc<str>> {
        self.expirations
            .iter()
            .take_while(move |(expires_at_ms, _)| *expires_at_ms <= now_ms)
            .map(|(_, key)| key)
    }

    pub(crate) fn count_live(&self, now_ms: u64) -> usize {
        self.records.len() - self.iter_expired_keys(now_ms).count()
    }
}
