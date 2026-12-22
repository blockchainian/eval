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

impl StoredRecord {
    fn is_expired(&self, now_ms: u64) -> bool {
        match self.meta.expires_at_ms {
            Some(expires_at_ms) => now_ms >= expires_at_ms,
            None => false,
        }
    }
}

#[derive(Debug, Clone)]
enum TxMutation {
    Put(StoredRecord),
    Delete,
}

#[derive(Debug)]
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
        let entry = self.find_live_record(key, now_ms).map(|record| Entry {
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
        validate_key(&key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self
            .find_live_record(&key, now_ms)
            .map(|record| record.meta.version);

        validate_set_options(&key, &options, live_version)?;

        let next_version = match live_version {
            Some(previous_version) => previous_version + 1,
            None => 1,
        };
        let expires_at_ms = options
            .ttl_ms
            .map(|ttl_ms| now_ms.saturating_add(ttl_ms));
        let meta = EntryMeta {
            version: next_version,
            expires_at_ms,
        };
        let record = StoredRecord {
            value,
            meta: meta.clone(),
        };

        if let Some(active_tx) = self.transactions.last_mut() {
            active_tx.insert(key, TxMutation::Put(record));
        } else {
            self.base.insert(key, record);
        }

        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        if self.find_live_record(key, now_ms).is_none() {
            return Ok(false);
        }

        self.remove_key(key);
        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self
            .find_live_record(key, now_ms)
            .map(|record| record.meta.version);

        if live_version != Some(expected_version) {
            return Err(StoreError::VersionMismatch {
                key: key.to_string(),
                expected: expected_version,
                actual: live_version,
            });
        }

        self.remove_key(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now_ms = self.clock.now_ms();
        let mut results = Vec::new();

        for (key, record) in self.iter_live_prefix(prefix, now_ms) {
            results.push(Entry {
                key: key.to_string(),
                value: record.value.clone(),
                meta: record.meta.clone(),
            });

            if limit == Some(results.len()) {
                break;
            }
        }

        results
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            return self
                .base
                .values()
                .filter(|record| !record.is_expired(now_ms))
                .count();
        }

        self.iter_live_prefix("", now_ms).count()
    }

    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            return !self
                .base
                .values()
                .any(|record| !record.is_expired(now_ms));
        }

        self.iter_live_prefix("", now_ms).next().is_none()
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            let before_count = self.base.len();
            self.base.retain(|_, record| !record.is_expired(now_ms));
            return before_count - self.base.len();
        }

        let innermost_index = self.transactions.len() - 1;
        let expired_keys: Vec<String> = self.transactions[innermost_index]
            .iter()
            .filter_map(|(key, mutation)| match mutation {
                TxMutation::Put(record) if record.is_expired(now_ms) => Some(key.clone()),
                _ => None,
            })
            .collect();

        let purged_count = expired_keys.len();

        for key in expired_keys {
            if self.has_outer_put(&key, innermost_index) {
                self.transactions[innermost_index].insert(key, TxMutation::Delete);
            } else {
                self.transactions[innermost_index].remove(&key);
            }
        }

        purged_count
    }

    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let committed_layer = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        if let Some(parent_layer) = self.transactions.last_mut() {
            for (key, mutation) in committed_layer {
                parent_layer.insert(key, mutation);
            }
        } else {
            for (key, mutation) in committed_layer {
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
        self.transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }

    fn find_live_record(&self, key: &str, now_ms: u64) -> Option<&StoredRecord> {
        for tx_layer in self.transactions.iter().rev() {
            if let Some(mutation) = tx_layer.get(key) {
                return match mutation {
                    TxMutation::Put(record) if !record.is_expired(now_ms) => Some(record),
                    TxMutation::Put(_) | TxMutation::Delete => None,
                };
            }
        }

        self.base
            .get(key)
            .filter(|record| !record.is_expired(now_ms))
    }

    fn remove_key(&mut self, key: &str) {
        if let Some(active_tx) = self.transactions.last_mut() {
            active_tx.insert(key.to_string(), TxMutation::Delete);
        } else {
            self.base.remove(key);
        }
    }

    fn has_outer_put(&self, key: &str, innermost_index: usize) -> bool {
        for tx_layer in self.transactions[..innermost_index].iter().rev() {
            if let Some(mutation) = tx_layer.get(key) {
                return matches!(mutation, TxMutation::Put(_));
            }
        }

        self.base.contains_key(key)
    }

    fn iter_live_prefix<'a>(&'a self, prefix: &'a str, now_ms: u64) -> LivePrefixIter<'a> {
        let mut layer_iters = Vec::with_capacity(self.transactions.len() + 1);

        for tx_layer in self.transactions.iter().rev() {
            let range = tx_layer.range::<str, _>((Bound::Included(prefix), Bound::Unbounded));
            layer_iters.push(LayerIter::Tx(range));
        }

        let base_range = self
            .base
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded));
        layer_iters.push(LayerIter::Base(base_range));

        LivePrefixIter::new(prefix, now_ms, layer_iters)
    }
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }

    Ok(())
}

fn validate_set_options(
    key: &str,
    options: &SetOptions,
    live_version: Option<u64>,
) -> Result<(), StoreError> {
    if options.only_if_absent && live_version.is_some() {
        return Err(StoreError::KeyAlreadyExists {
            key: key.to_string(),
        });
    }

    if options.only_if_present && live_version.is_none() {
        return Err(StoreError::KeyNotFound {
            key: key.to_string(),
        });
    }

    if let Some(expected_version) = options.expected_version {
        if live_version != Some(expected_version) {
            return Err(StoreError::VersionMismatch {
                key: key.to_string(),
                expected: expected_version,
                actual: live_version,
            });
        }
    }

    Ok(())
}

enum LayerIter<'a> {
    Base(Range<'a, String, StoredRecord>),
    Tx(Range<'a, String, TxMutation>),
}

impl<'a> LayerIter<'a> {
    fn next_matching(&mut self, prefix: &str) -> Option<(&'a str, Option<&'a StoredRecord>)> {
        let (key, record) = match self {
            Self::Base(iter) => {
                let (key, record) = iter.next()?;
                (key.as_str(), Some(record))
            }
            Self::Tx(iter) => {
                let (key, mutation) = iter.next()?;
                let record = match mutation {
                    TxMutation::Put(record) => Some(record),
                    TxMutation::Delete => None,
                };
                (key.as_str(), record)
            }
        };

        if key.starts_with(prefix) {
            Some((key, record))
        } else {
            None
        }
    }
}

struct MergeCandidate<'a> {
    key: &'a str,
    layer_priority: usize,
    record: Option<&'a StoredRecord>,
}

impl Eq for MergeCandidate<'_> {}

impl PartialEq for MergeCandidate<'_> {
    fn eq(&self, other: &Self) -> bool {
        self.key == other.key && self.layer_priority == other.layer_priority
    }
}

impl Ord for MergeCandidate<'_> {
    fn cmp(&self, other: &Self) -> Ordering {
        other
            .key
            .cmp(self.key)
            .then_with(|| other.layer_priority.cmp(&self.layer_priority))
    }
}

impl PartialOrd for MergeCandidate<'_> {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

struct LivePrefixIter<'a> {
    prefix: &'a str,
    now_ms: u64,
    layer_iters: Vec<LayerIter<'a>>,
    heap: BinaryHeap<MergeCandidate<'a>>,
}

impl<'a> LivePrefixIter<'a> {
    fn new(prefix: &'a str, now_ms: u64, mut layer_iters: Vec<LayerIter<'a>>) -> Self {
        let mut heap = BinaryHeap::with_capacity(layer_iters.len());

        for (layer_priority, layer_iter) in layer_iters.iter_mut().enumerate() {
            if let Some((key, record)) = layer_iter.next_matching(prefix) {
                heap.push(MergeCandidate {
                    key,
                    layer_priority,
                    record,
                });
            }
        }

        Self {
            prefix,
            now_ms,
            layer_iters,
            heap,
        }
    }

    fn advance_layer(&mut self, layer_priority: usize) {
        if let Some((key, record)) = self.layer_iters[layer_priority].next_matching(self.prefix) {
            self.heap.push(MergeCandidate {
                key,
                layer_priority,
                record,
            });
        }
    }
}

impl<'a> Iterator for LivePrefixIter<'a> {
    type Item = (&'a str, &'a StoredRecord);

    fn next(&mut self) -> Option<Self::Item> {
        loop {
            let winner = self.heap.pop()?;
            self.advance_layer(winner.layer_priority);

            // Discard shadowed entries for the same key from outer layers.
            while let Some(next_candidate) = self.heap.peek() {
                if next_candidate.key != winner.key {
                    break;
                }

                let shadowed = self.heap.pop().expect("heap peek succeeded");
                self.advance_layer(shadowed.layer_priority);
            }

            if let Some(record) = winner.record {
                if !record.is_expired(self.now_ms) {
                    return Some((winner.key, record));
                }
            }
        }
    }
}
