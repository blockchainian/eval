use std::cmp::Ordering;
use std::collections::{BTreeMap, BinaryHeap};
use std::ops::Bound;

use crate::clock::{KvClock, SystemClock};
use crate::errors::KvError;
use crate::types::{KvEntry, WriteMetadata, WriteOptions};

#[derive(Debug)]
pub struct KvStore<C: KvClock = SystemClock> {
    clock: C,
    base_entries_by_key: BTreeMap<String, StoredEntry>,
    transaction_layers: Vec<TransactionLayer>,
}

impl Default for KvStore<SystemClock> {
    fn default() -> Self {
        Self::new()
    }
}

impl KvStore<SystemClock> {
    pub fn new() -> Self {
        Self::with_clock(SystemClock)
    }
}

impl<C: KvClock> KvStore<C> {
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            base_entries_by_key: BTreeMap::new(),
            transaction_layers: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<KvEntry>, KvError> {
        validate_non_empty_key(key)?;

        let now_ms = self.clock.now_ms();
        let live_entry = self
            .resolve_live_entry(key, now_ms)
            .map(|stored| stored.to_kv_entry(key));

        Ok(live_entry)
    }

    pub fn put(
        &mut self,
        key: impl Into<String>,
        value_bytes: impl Into<Vec<u8>>,
    ) -> Result<WriteMetadata, KvError> {
        self.put_with_options(key, value_bytes, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: impl Into<String>,
        value_bytes: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, KvError> {
        let key_string = key.into();
        validate_non_empty_key(&key_string)?;

        let now_ms = self.clock.now_ms();
        let current_live_version = self
            .resolve_live_entry(&key_string, now_ms)
            .map(|stored| stored.version);

        if options.only_if_absent && current_live_version.is_some() {
            return Err(KvError::KeyAlreadyExists { key: key_string });
        }

        if options.only_if_present && current_live_version.is_none() {
            return Err(KvError::KeyNotFound { key: key_string });
        }

        if let Some(expected_version) = options.expected_version {
            if current_live_version != Some(expected_version) {
                return Err(KvError::VersionMismatch {
                    key: key_string,
                    expected_version,
                    actual_version: current_live_version,
                });
            }
        }

        let next_version = current_live_version.map_or(1, |version| version.saturating_add(1));
        let expires_at_ms = options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms));
        let stored_entry = StoredEntry {
            value_bytes: value_bytes.into(),
            version: next_version,
            expires_at_ms,
        };

        self.write_entry_to_current_scope(key_string, stored_entry);

        Ok(WriteMetadata {
            version: next_version,
            expires_at_ms,
        })
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        validate_non_empty_key(key)?;

        let now_ms = self.clock.now_ms();
        if self.resolve_live_entry(key, now_ms).is_none() {
            return Ok(false);
        }

        self.remove_entry_from_current_scope(key);

        Ok(true)
    }

    pub fn delete_if_version(&mut self, key: &str, expected_version: u64) -> Result<bool, KvError> {
        validate_non_empty_key(key)?;

        let now_ms = self.clock.now_ms();
        let actual_version = self
            .resolve_live_entry(key, now_ms)
            .map(|stored| stored.version);

        if actual_version != Some(expected_version) {
            return Err(KvError::VersionMismatch {
                key: key.to_string(),
                expected_version,
                actual_version,
            });
        }

        self.remove_entry_from_current_scope(key);

        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<KvEntry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now_ms = self.clock.now_ms();
        let mut results = Vec::new();
        let mut merge_iter = self.iter_live_entries_with_prefix(prefix, now_ms);

        for (key, stored) in &mut merge_iter {
            results.push(stored.to_kv_entry(key));

            if let Some(max_count) = limit {
                if results.len() >= max_count {
                    break;
                }
            }
        }

        results
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();
        if self.transaction_layers.is_empty() {
            return self
                .base_entries_by_key
                .values()
                .filter(|stored| !stored.is_expired_at(now_ms))
                .count();
        }

        self.iter_live_entries_with_prefix("", now_ms).count()
    }

    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.now_ms();
        if self.transaction_layers.is_empty() {
            return !self
                .base_entries_by_key
                .values()
                .any(|stored| !stored.is_expired_at(now_ms));
        }

        self.iter_live_entries_with_prefix("", now_ms)
            .next()
            .is_none()
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transaction_layers.is_empty() {
            let initial_count = self.base_entries_by_key.len();
            self.base_entries_by_key
                .retain(|_, stored| !stored.is_expired_at(now_ms));
            return initial_count - self.base_entries_by_key.len();
        }

        let innermost_index = self.transaction_layers.len() - 1;
        let expired_keys: Vec<String> = self.transaction_layers[innermost_index]
            .entries_by_key
            .iter()
            .filter_map(|(key, tx_entry)| match tx_entry {
                TransactionEntry::Put(stored) if stored.is_expired_at(now_ms) => Some(key.clone()),
                _ => None,
            })
            .collect();

        let removed_count = expired_keys.len();

        for key in expired_keys {
            let has_outer_entry = self.has_entry_in_outer_scopes(&key, innermost_index);
            let innermost_entries = &mut self.transaction_layers[innermost_index].entries_by_key;

            if has_outer_entry {
                innermost_entries.insert(key, TransactionEntry::Delete);
            } else {
                innermost_entries.remove(&key);
            }
        }

        removed_count
    }

    pub fn begin_transaction(&mut self) {
        self.transaction_layers.push(TransactionLayer::default());
    }

    pub fn transaction_depth(&self) -> usize {
        self.transaction_layers.len()
    }

    pub fn commit_transaction(&mut self) -> Result<(), KvError> {
        let committed_layer = self
            .transaction_layers
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        if let Some(parent_layer) = self.transaction_layers.last_mut() {
            for (key, tx_entry) in committed_layer.entries_by_key {
                parent_layer.entries_by_key.insert(key, tx_entry);
            }
        } else {
            for (key, tx_entry) in committed_layer.entries_by_key {
                match tx_entry {
                    TransactionEntry::Put(stored) => {
                        self.base_entries_by_key.insert(key, stored);
                    }
                    TransactionEntry::Delete => {
                        self.base_entries_by_key.remove(&key);
                    }
                }
            }
        }

        Ok(())
    }

    pub fn rollback_transaction(&mut self) -> Result<(), KvError> {
        self.transaction_layers
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        Ok(())
    }

    // Internal lookup and scope mutation helpers

    fn resolve_live_entry(&self, key: &str, now_ms: u64) -> Option<&StoredEntry> {
        for layer in self.transaction_layers.iter().rev() {
            if let Some(tx_entry) = layer.entries_by_key.get(key) {
                return match tx_entry {
                    TransactionEntry::Put(stored) if !stored.is_expired_at(now_ms) => Some(stored),
                    TransactionEntry::Put(_) | TransactionEntry::Delete => None,
                };
            }
        }

        self.base_entries_by_key
            .get(key)
            .filter(|stored| !stored.is_expired_at(now_ms))
    }

    fn write_entry_to_current_scope(&mut self, key: String, stored_entry: StoredEntry) {
        if let Some(innermost_layer) = self.transaction_layers.last_mut() {
            innermost_layer
                .entries_by_key
                .insert(key, TransactionEntry::Put(stored_entry));
        } else {
            self.base_entries_by_key.insert(key, stored_entry);
        }
    }

    fn remove_entry_from_current_scope(&mut self, key: &str) {
        if let Some(innermost_layer) = self.transaction_layers.last_mut() {
            innermost_layer
                .entries_by_key
                .insert(key.to_string(), TransactionEntry::Delete);
        } else {
            self.base_entries_by_key.remove(key);
        }
    }

    fn has_entry_in_outer_scopes(&self, key: &str, innermost_index: usize) -> bool {
        for layer in self.transaction_layers[..innermost_index].iter().rev() {
            if layer.entries_by_key.contains_key(key) {
                return true;
            }
        }

        self.base_entries_by_key.contains_key(key)
    }

    fn iter_live_entries_with_prefix<'a>(
        &'a self,
        prefix: &'a str,
        now_ms: u64,
    ) -> MergedLiveEntryIter<'a> {
        let mut sources = Vec::with_capacity(self.transaction_layers.len() + 1);

        // Priority 0 is the innermost transaction; higher priority numbers are older scopes.
        for layer in self.transaction_layers.iter().rev() {
            sources.push(LayerRangeSource::Transaction(
                layer.entries_by_key.range::<str, _>((
                    Bound::Included(prefix),
                    Bound::Unbounded,
                )),
            ));
        }

        sources.push(LayerRangeSource::Base(
            self.base_entries_by_key
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded)),
        ));

        MergedLiveEntryIter::new(sources, prefix, now_ms)
    }
}

#[derive(Debug, Clone)]
struct StoredEntry {
    value_bytes: Vec<u8>,
    version: u64,
    expires_at_ms: Option<u64>,
}

impl StoredEntry {
    fn is_expired_at(&self, now_ms: u64) -> bool {
        match self.expires_at_ms {
            Some(expires_at_ms) => now_ms >= expires_at_ms,
            None => false,
        }
    }

    fn to_kv_entry(&self, key: &str) -> KvEntry {
        KvEntry {
            key: key.to_string(),
            value_bytes: self.value_bytes.clone(),
            version: self.version,
            expires_at_ms: self.expires_at_ms,
        }
    }
}

#[derive(Debug)]
enum TransactionEntry {
    Put(StoredEntry),
    Delete,
}

#[derive(Debug, Default)]
struct TransactionLayer {
    entries_by_key: BTreeMap<String, TransactionEntry>,
}

enum LayerRangeSource<'a> {
    Transaction(std::collections::btree_map::Range<'a, String, TransactionEntry>),
    Base(std::collections::btree_map::Range<'a, String, StoredEntry>),
}

impl<'a> LayerRangeSource<'a> {
    fn next_with_prefix(&mut self, prefix: &str) -> Option<(&'a str, Option<&'a StoredEntry>)> {
        let (key, maybe_entry) = match self {
            LayerRangeSource::Transaction(range) => {
                let (key, tx_entry) = range.next()?;
                let entry_ref = match tx_entry {
                    TransactionEntry::Put(stored) => Some(stored),
                    TransactionEntry::Delete => None,
                };
                (key.as_str(), entry_ref)
            }
            LayerRangeSource::Base(range) => {
                let (key, stored) = range.next()?;
                (key.as_str(), Some(stored))
            }
        };

        if !key.starts_with(prefix) {
            return None;
        }

        Some((key, maybe_entry))
    }
}

struct HeapItem<'a> {
    key: &'a str,
    scope_priority: usize,
    entry: Option<&'a StoredEntry>,
}

impl Eq for HeapItem<'_> {}

impl PartialEq for HeapItem<'_> {
    fn eq(&self, other: &Self) -> bool {
        self.key == other.key && self.scope_priority == other.scope_priority
    }
}

impl Ord for HeapItem<'_> {
    fn cmp(&self, other: &Self) -> Ordering {
        // Reverse ordering so BinaryHeap behaves as a min-heap by (key, scope_priority).
        other
            .key
            .cmp(self.key)
            .then_with(|| other.scope_priority.cmp(&self.scope_priority))
    }
}

impl PartialOrd for HeapItem<'_> {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

struct MergedLiveEntryIter<'a> {
    sources: Vec<LayerRangeSource<'a>>,
    heap: BinaryHeap<HeapItem<'a>>,
    prefix: &'a str,
    now_ms: u64,
}

impl<'a> MergedLiveEntryIter<'a> {
    fn new(mut sources: Vec<LayerRangeSource<'a>>, prefix: &'a str, now_ms: u64) -> Self {
        let mut heap = BinaryHeap::with_capacity(sources.len());

        for (scope_priority, source) in sources.iter_mut().enumerate() {
            if let Some((key, entry)) = source.next_with_prefix(prefix) {
                heap.push(HeapItem {
                    key,
                    scope_priority,
                    entry,
                });
            }
        }

        Self {
            sources,
            heap,
            prefix,
            now_ms,
        }
    }

    fn advance_source(&mut self, scope_priority: usize) {
        if let Some((key, entry)) = self.sources[scope_priority].next_with_prefix(self.prefix) {
            self.heap.push(HeapItem {
                key,
                scope_priority,
                entry,
            });
        }
    }
}

impl<'a> Iterator for MergedLiveEntryIter<'a> {
    type Item = (&'a str, &'a StoredEntry);

    fn next(&mut self) -> Option<Self::Item> {
        while let Some(top_item) = self.heap.pop() {
            let winning_key = top_item.key;
            self.advance_source(top_item.scope_priority);

            // Discard shadowed entries for the same key from older scopes.
            while let Some(peeked_item) = self.heap.peek() {
                if peeked_item.key != winning_key {
                    break;
                }

                let shadowed_priority = peeked_item.scope_priority;
                self.heap.pop();
                self.advance_source(shadowed_priority);
            }

            if let Some(stored) = top_item.entry {
                if !stored.is_expired_at(self.now_ms) {
                    return Some((winning_key, stored));
                }
            }
        }

        None
    }
}

fn validate_non_empty_key(key: &str) -> Result<(), KvError> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }

    Ok(())
}
