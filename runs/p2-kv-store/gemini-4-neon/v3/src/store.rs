use std::cmp::Ordering;
use std::collections::btree_map::Range;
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

#[derive(Debug, Clone)]
enum TxMutation {
    Put(StoredRecord),
    Delete,
}

enum LayerRange<'a> {
    Base(Range<'a, String, StoredRecord>),
    Tx(Range<'a, String, TxMutation>),
}

impl<'a> LayerRange<'a> {
    fn next_entry(&mut self) -> Option<(&'a str, Option<&'a StoredRecord>)> {
        match self {
            LayerRange::Base(iter) => iter.next().map(|(k, record)| (k.as_str(), Some(record))),
            LayerRange::Tx(iter) => iter.next().map(|(k, mutation)| match mutation {
                TxMutation::Put(record) => (k.as_str(), Some(record)),
                TxMutation::Delete => (k.as_str(), None),
            }),
        }
    }
}

struct HeapItem<'a> {
    key: &'a str,
    // Higher layer_index means a more recent (inner) transaction layer; 0 is base.
    layer_index: usize,
    record: Option<&'a StoredRecord>,
}

impl Eq for HeapItem<'_> {}

impl PartialEq for HeapItem<'_> {
    fn eq(&self, other: &Self) -> bool {
        self.key == other.key && self.layer_index == other.layer_index
    }
}

impl Ord for HeapItem<'_> {
    fn cmp(&self, other: &Self) -> Ordering {
        // BinaryHeap is a max-heap; reverse key order for ascending lexicographical output,
        // and keep higher layer_index first so the innermost layer wins ties.
        other
            .key
            .cmp(self.key)
            .then_with(|| self.layer_index.cmp(&other.layer_index))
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
    transactions: Vec<BTreeMap<String, TxMutation>>,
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

        let now_ms = self.clock.now_ms();
        let entry = self.resolve_live_record(key, now_ms).map(|record| Entry {
            key: key.to_owned(),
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
        validate_key(&key)?;

        let now_ms = self.clock.now_ms();
        let existing_version = self
            .resolve_live_record(&key, now_ms)
            .map(|record| record.meta.version);

        if options.only_if_absent && existing_version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }

        if options.only_if_present && existing_version.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }

        if let Some(expected) = options.expected_version {
            if existing_version != Some(expected) {
                return Err(StoreError::VersionMismatch {
                    key,
                    expected,
                    actual: existing_version,
                });
            }
        }

        let version = match existing_version {
            Some(prev_version) => prev_version + 1,
            None => 1,
        };
        let expires_at_ms = options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl));
        let meta = EntryMeta {
            version,
            expires_at_ms,
        };
        let record = StoredRecord {
            value,
            meta: meta.clone(),
        };

        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key, TxMutation::Put(record));
        } else {
            self.base.insert(key, record);
        }

        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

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
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let actual_version = self
            .resolve_live_record(key, now_ms)
            .map(|record| record.meta.version);

        if actual_version != Some(expected_version) {
            return Err(StoreError::VersionMismatch {
                key: key.to_owned(),
                expected: expected_version,
                actual: actual_version,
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

        if self.transactions.is_empty() {
            for (key, record) in self
                .base
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            {
                if !key.starts_with(prefix) {
                    break;
                }
                if !is_expired(&record.meta, now_ms) {
                    results.push(Entry {
                        key: key.clone(),
                        value: record.value.clone(),
                        meta: record.meta.clone(),
                    });
                    if Some(results.len()) == limit {
                        break;
                    }
                }
            }
            return results;
        }

        self.visit_merged_prefix(prefix, |key, record| {
            if !is_expired(&record.meta, now_ms) {
                results.push(Entry {
                    key: key.to_owned(),
                    value: record.value.clone(),
                    meta: record.meta.clone(),
                });
                if Some(results.len()) == limit {
                    return false;
                }
            }
            true
        });

        results
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            return self
                .base
                .values()
                .filter(|record| !is_expired(&record.meta, now_ms))
                .count();
        }

        let mut count = 0;
        self.visit_merged_prefix("", |_key, record| {
            if !is_expired(&record.meta, now_ms) {
                count += 1;
            }
            true
        });
        count
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            let before = self.base.len();
            self.base
                .retain(|_key, record| !is_expired(&record.meta, now_ms));
            return before - self.base.len();
        }

        let inner_index = self.transactions.len() - 1;
        let expired_keys: Vec<String> = self.transactions[inner_index]
            .iter()
            .filter_map(|(key, mutation)| match mutation {
                TxMutation::Put(record) if is_expired(&record.meta, now_ms) => Some(key.clone()),
                _ => None,
            })
            .collect();

        let removed = expired_keys.len();
        for key in expired_keys {
            let shadows_outer = self.exists_in_outer_layers(&key, inner_index);
            if shadows_outer {
                self.transactions[inner_index].insert(key, TxMutation::Delete);
            } else {
                self.transactions[inner_index].remove(&key);
            }
        }

        removed
    }

    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let Some(inner) = self.transactions.pop() else {
            return Err(StoreError::NoActiveTransaction);
        };

        if let Some(parent) = self.transactions.last_mut() {
            for (key, mutation) in inner {
                parent.insert(key, mutation);
            }
        } else {
            for (key, mutation) in inner {
                match mutation {
                    TxMutation::Put(record) => {
                        self.base.insert(key, record);
                    }
                    TxMutation::Delete => {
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
            if let Some(mutation) = layer.get(key) {
                return match mutation {
                    TxMutation::Put(record) if !is_expired(&record.meta, now_ms) => Some(record),
                    TxMutation::Put(_) | TxMutation::Delete => None,
                };
            }
        }

        self.base
            .get(key)
            .filter(|record| !is_expired(&record.meta, now_ms))
    }

    fn apply_delete(&mut self, key: &str) {
        if self.transactions.is_empty() {
            self.base.remove(key);
            return;
        }

        let inner_index = self.transactions.len() - 1;
        if self.exists_in_outer_layers(key, inner_index) {
            self.transactions[inner_index].insert(key.to_owned(), TxMutation::Delete);
        } else {
            self.transactions[inner_index].remove(key);
        }
    }

    fn exists_in_outer_layers(&self, key: &str, below_tx_index: usize) -> bool {
        for layer in self.transactions[..below_tx_index].iter().rev() {
            if let Some(mutation) = layer.get(key) {
                return matches!(mutation, TxMutation::Put(_));
            }
        }

        self.base.contains_key(key)
    }

    fn visit_merged_prefix<'a, F>(&'a self, prefix: &str, mut visit: F)
    where
        F: FnMut(&'a str, &'a StoredRecord) -> bool,
    {
        let mut ranges = Vec::with_capacity(1 + self.transactions.len());
        ranges.push(LayerRange::Base(
            self.base
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded)),
        ));
        for layer in &self.transactions {
            ranges.push(LayerRange::Tx(
                layer.range::<str, _>((Bound::Included(prefix), Bound::Unbounded)),
            ));
        }

        let mut heap = BinaryHeap::with_capacity(ranges.len());
        for (layer_index, range) in ranges.iter_mut().enumerate() {
            if let Some((key, record)) = range.next_entry() {
                if key.starts_with(prefix) {
                    heap.push(HeapItem {
                        key,
                        layer_index,
                        record,
                    });
                }
            }
        }

        while let Some(top) = heap.pop() {
            let current_key = top.key;
            let winning_record = top.record;

            push_next_matching(&mut heap, &mut ranges[top.layer_index], top.layer_index, prefix);

            // Drain older layers that also hold current_key so each key is visited once.
            while let Some(peeked) = heap.peek() {
                if peeked.key != current_key {
                    break;
                }
                let duplicate = heap.pop().expect("peeked item must exist");
                push_next_matching(
                    &mut heap,
                    &mut ranges[duplicate.layer_index],
                    duplicate.layer_index,
                    prefix,
                );
            }

            if let Some(record) = winning_record {
                if !visit(current_key, record) {
                    break;
                }
            }
        }
    }
}

fn push_next_matching<'a>(
    heap: &mut BinaryHeap<HeapItem<'a>>,
    range: &mut LayerRange<'a>,
    layer_index: usize,
    prefix: &str,
) {
    if let Some((key, record)) = range.next_entry() {
        if key.starts_with(prefix) {
            heap.push(HeapItem {
                key,
                layer_index,
                record,
            });
        }
    }
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }

    Ok(())
}

fn is_expired(meta: &EntryMeta, now_ms: u64) -> bool {
    match meta.expires_at_ms {
        Some(expires_at_ms) => now_ms >= expires_at_ms,
        None => false,
    }
}
