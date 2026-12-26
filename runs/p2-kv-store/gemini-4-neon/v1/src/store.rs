use std::cmp::{Ordering, Reverse};
use std::collections::{BTreeMap, BinaryHeap};
use std::ops::Bound;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

#[derive(Debug, Clone)]
struct StoredRecord {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl StoredRecord {
    fn is_expired(&self, now_ms: u64) -> bool {
        match self.meta.expires_at_ms {
            Some(expires_at) => now_ms >= expires_at,
            None => false,
        }
    }
}

#[derive(Debug, Clone)]
enum TxEntry {
    Upsert(StoredRecord),
    Delete,
}

type TxLayer = BTreeMap<String, TxEntry>;

enum LayerCursor<'a> {
    Transaction(std::collections::btree_map::Range<'a, String, TxEntry>),
    Base(std::collections::btree_map::Range<'a, String, StoredRecord>),
}

impl<'a> LayerCursor<'a> {
    fn next_with_prefix(&mut self, prefix: &str) -> Option<(&'a str, Option<&'a StoredRecord>)> {
        let next_item = match self {
            LayerCursor::Transaction(iter) => iter.next().map(|(key, entry)| {
                let record = match entry {
                    TxEntry::Upsert(stored) => Some(stored),
                    TxEntry::Delete => None,
                };
                (key.as_str(), record)
            }),
            LayerCursor::Base(iter) => {
                iter.next().map(|(key, stored)| (key.as_str(), Some(stored)))
            }
        };

        match next_item {
            Some((key, record)) if key.starts_with(prefix) => Some((key, record)),
            _ => None,
        }
    }
}

struct HeapItem<'a> {
    key: &'a str,
    layer_rank: usize,
    record: Option<&'a StoredRecord>,
}

impl Eq for HeapItem<'_> {}

impl PartialEq for HeapItem<'_> {
    fn eq(&self, other: &Self) -> bool {
        self.key == other.key && self.layer_rank == other.layer_rank
    }
}

impl Ord for HeapItem<'_> {
    fn cmp(&self, other: &Self) -> Ordering {
        self.key
            .cmp(other.key)
            .then_with(|| self.layer_rank.cmp(&other.layer_rank))
    }
}

impl PartialOrd for HeapItem<'_> {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, StoredRecord>,
    transactions: Vec<TxLayer>,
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
        validate_non_empty_key(key)?;
        let now_ms = self.clock.now_ms();

        let entry = self.resolve_live_record(key, now_ms).map(|record| Entry {
            key: key.to_string(),
            value: record.value.clone(),
            meta: record.meta.clone(),
        });

        Ok(entry)
    }

    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        validate_non_empty_key(&key)?;

        let now_ms = self.clock.now_ms();
        let current_version = self
            .resolve_live_record(&key, now_ms)
            .map(|record| record.meta.version);

        // Validate conditional write preconditions before mutating state.
        if options.only_if_absent && current_version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }

        if options.only_if_present && current_version.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }

        if let Some(expected) = options.expected_version {
            if current_version != Some(expected) {
                return Err(StoreError::VersionMismatch {
                    key,
                    expected,
                    actual: current_version,
                });
            }
        }

        let next_version = match current_version {
            Some(version) => version + 1,
            None => 1,
        };
        let expires_at_ms = options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl));
        let meta = EntryMeta {
            version: next_version,
            expires_at_ms,
        };
        let record = StoredRecord {
            value,
            meta: meta.clone(),
        };

        if let Some(inner_layer) = self.transactions.last_mut() {
            inner_layer.insert(key, TxEntry::Upsert(record));
        } else {
            self.base.insert(key, record);
        }

        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_non_empty_key(key)?;
        let now_ms = self.clock.now_ms();

        if self.resolve_live_record(key, now_ms).is_none() {
            return Ok(false);
        }

        self.apply_delete(key);
        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_non_empty_key(key)?;
        let now_ms = self.clock.now_ms();

        let current_version = self
            .resolve_live_record(key, now_ms)
            .map(|record| record.meta.version);

        if current_version != Some(expected_version) {
            return Err(StoreError::VersionMismatch {
                key: key.to_string(),
                expected: expected_version,
                actual: current_version,
            });
        }

        self.apply_delete(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now_ms = self.clock.now_ms();
        let mut results = Vec::new();

        self.visit_live_entries_with_prefix(prefix, now_ms, |key, record| {
            results.push(Entry {
                key: key.to_string(),
                value: record.value.clone(),
                meta: record.meta.clone(),
            });

            match limit {
                Some(max_entries) => results.len() < max_entries,
                None => true,
            }
        });

        results
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();
        let mut count = 0;

        self.visit_live_entries_with_prefix("", now_ms, |_key, _record| {
            count += 1;
            true
        });

        count
    }

    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.now_ms();
        let mut found_live = false;

        self.visit_live_entries_with_prefix("", now_ms, |_key, _record| {
            found_live = true;
            false
        });

        !found_live
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            let before = self.base.len();
            self.base.retain(|_key, record| !record.is_expired(now_ms));
            return before - self.base.len();
        }

        // In a transaction, remove expired upserts from the innermost layer while
        // keeping a tombstone if an outer layer still holds that key.
        let inner_idx = self.transactions.len() - 1;
        let expired_keys: Vec<String> = self.transactions[inner_idx]
            .iter()
            .filter_map(|(key, entry)| match entry {
                TxEntry::Upsert(record) if record.is_expired(now_ms) => Some(key.clone()),
                _ => None,
            })
            .collect();

        let removed_count = expired_keys.len();

        for key in expired_keys {
            let shadowed_outer = self.has_outer_entry(&key, inner_idx);
            let inner_layer = &mut self.transactions[inner_idx];
            if shadowed_outer {
                inner_layer.insert(key, TxEntry::Delete);
            } else {
                inner_layer.remove(&key);
            }
        }

        removed_count
    }

    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let inner_layer = match self.transactions.pop() {
            Some(layer) => layer,
            None => return Err(StoreError::NoActiveTransaction),
        };

        if let Some(parent_layer) = self.transactions.last_mut() {
            for (key, entry) in inner_layer {
                parent_layer.insert(key, entry);
            }
        } else {
            for (key, entry) in inner_layer {
                match entry {
                    TxEntry::Upsert(record) => {
                        self.base.insert(key, record);
                    }
                    TxEntry::Delete => {
                        self.base.remove(&key);
                    }
                }
            }
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        if self.transactions.pop().is_none() {
            return Err(StoreError::NoActiveTransaction);
        }

        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }

    fn resolve_live_record(&self, key: &str, now_ms: u64) -> Option<&StoredRecord> {
        for layer in self.transactions.iter().rev() {
            if let Some(entry) = layer.get(key) {
                return match entry {
                    TxEntry::Upsert(record) if !record.is_expired(now_ms) => Some(record),
                    _ => None,
                };
            }
        }

        match self.base.get(key) {
            Some(record) if !record.is_expired(now_ms) => Some(record),
            _ => None,
        }
    }

    fn apply_delete(&mut self, key: &str) {
        if let Some(inner_layer) = self.transactions.last_mut() {
            inner_layer.insert(key.to_string(), TxEntry::Delete);
        } else {
            self.base.remove(key);
        }
    }

    fn has_outer_entry(&self, key: &str, inner_idx: usize) -> bool {
        for layer in self.transactions[..inner_idx].iter().rev() {
            if let Some(entry) = layer.get(key) {
                return matches!(entry, TxEntry::Upsert(_));
            }
        }

        self.base.contains_key(key)
    }

    fn visit_live_entries_with_prefix<F>(&self, prefix: &str, now_ms: u64, mut visit: F)
    where
        F: FnMut(&str, &StoredRecord) -> bool,
    {
        if self.transactions.is_empty() {
            for (key, record) in self.base.range::<str, _>((Bound::Included(prefix), Bound::Unbounded)) {
                if !key.starts_with(prefix) {
                    break;
                }
                if !record.is_expired(now_ms) && !visit(key.as_str(), record) {
                    break;
                }
            }
            return;
        }

        // K-way merge across transaction layers (rank 0 = innermost) and base store.
        let mut cursors = Vec::with_capacity(self.transactions.len() + 1);
        for layer in self.transactions.iter().rev() {
            let range = layer.range::<str, _>((Bound::Included(prefix), Bound::Unbounded));
            cursors.push(LayerCursor::Transaction(range));
        }
        let base_range = self
            .base
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded));
        cursors.push(LayerCursor::Base(base_range));

        let mut heap = BinaryHeap::with_capacity(cursors.len());
        for (layer_rank, cursor) in cursors.iter_mut().enumerate() {
            if let Some((key, record)) = cursor.next_with_prefix(prefix) {
                heap.push(Reverse(HeapItem {
                    key,
                    layer_rank,
                    record,
                }));
            }
        }

        while let Some(Reverse(winner)) = heap.pop() {
            if let Some((next_key, next_record)) = cursors[winner.layer_rank].next_with_prefix(prefix)
            {
                heap.push(Reverse(HeapItem {
                    key: next_key,
                    layer_rank: winner.layer_rank,
                    record: next_record,
                }));
            }

            // Discard shadowed entries for the same key from outer layers.
            while let Some(Reverse(peeked)) = heap.peek() {
                if peeked.key != winner.key {
                    break;
                }
                let shadowed_rank = peeked.layer_rank;
                heap.pop();
                if let Some((next_key, next_record)) =
                    cursors[shadowed_rank].next_with_prefix(prefix)
                {
                    heap.push(Reverse(HeapItem {
                        key: next_key,
                        layer_rank: shadowed_rank,
                        record: next_record,
                    }));
                }
            }

            if let Some(record) = winner.record {
                if !record.is_expired(now_ms) && !visit(winner.key, record) {
                    break;
                }
            }
        }
    }
}

fn validate_non_empty_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }

    Ok(())
}
