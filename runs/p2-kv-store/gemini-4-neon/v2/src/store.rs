use std::collections::{BTreeMap, HashSet};
use std::iter::Peekable;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

#[derive(Debug, Clone)]
struct StoredEntry {
    value: Vec<u8>,
    meta: EntryMeta,
}

#[derive(Debug, Clone)]
enum TransactionChange {
    Put(StoredEntry),
    Delete,
}

enum LookupResult<'a> {
    Live(&'a StoredEntry),
    Absent,
}

#[derive(Debug)]
pub struct KvStore<C: Clock> {
    clock: C,
    base_entries: BTreeMap<String, StoredEntry>,
    tx_layers: Vec<BTreeMap<String, TransactionChange>>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            base_entries: BTreeMap::new(),
            tx_layers: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        match self.lookup_live_entry(key, now_ms) {
            LookupResult::Live(stored) => Ok(Some(Entry {
                key: key.to_string(),
                value: stored.value.clone(),
                meta: stored.meta.clone(),
            })),
            LookupResult::Absent => Ok(None),
        }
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
        let current_version = match self.lookup_live_entry(&key, now_ms) {
            LookupResult::Live(stored) => Some(stored.meta.version),
            LookupResult::Absent => None,
        };

        if options.only_if_absent && current_version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }

        if options.only_if_present && current_version.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }

        if let Some(expected_version) = options.expected_version {
            if current_version != Some(expected_version) {
                return Err(StoreError::VersionMismatch {
                    key,
                    expected: expected_version,
                    actual: current_version,
                });
            }
        }

        let next_version = current_version.map_or(1, |version| version + 1);
        let expires_at_ms = options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl));
        let meta = EntryMeta {
            version: next_version,
            expires_at_ms,
        };
        let stored_entry = StoredEntry {
            value,
            meta: meta.clone(),
        };

        if let Some(inner_layer) = self.tx_layers.last_mut() {
            inner_layer.insert(key, TransactionChange::Put(stored_entry));
        } else {
            self.base_entries.insert(key, stored_entry);
        }

        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        match self.lookup_live_entry(key, now_ms) {
            LookupResult::Live(_) => {
                self.apply_delete(key);
                Ok(true)
            }
            LookupResult::Absent => Ok(false),
        }
    }

    pub fn delete_if_version(&mut self, key: &str, expected_version: u64) -> Result<bool, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let current_version = match self.lookup_live_entry(key, now_ms) {
            LookupResult::Live(stored) => Some(stored.meta.version),
            LookupResult::Absent => None,
        };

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

        if self.tx_layers.is_empty() {
            return self.scan_base_prefix(prefix, limit, now_ms);
        }

        self.scan_layered_prefix(prefix, limit, now_ms)
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.tx_layers.is_empty() {
            return self
                .base_entries
                .values()
                .filter(|stored| !is_entry_expired(stored, now_ms))
                .count();
        }

        let mut overlaid_keys: HashSet<&str> = HashSet::new();
        for layer in &self.tx_layers {
            for key in layer.keys() {
                overlaid_keys.insert(key.as_str());
            }
        }

        let base_live_count = self
            .base_entries
            .iter()
            .filter(|(key, stored)| {
                !overlaid_keys.contains(key.as_str()) && !is_entry_expired(stored, now_ms)
            })
            .count();

        let overlaid_live_count = overlaid_keys
            .into_iter()
            .filter(|key| matches!(self.lookup_live_entry(key, now_ms), LookupResult::Live(_)))
            .count();

        base_live_count + overlaid_live_count
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.tx_layers.is_empty() {
            let before_count = self.base_entries.len();
            self.base_entries
                .retain(|_, stored| !is_entry_expired(stored, now_ms));
            return before_count - self.base_entries.len();
        }

        let inner_idx = self.tx_layers.len() - 1;
        let expired_keys: Vec<String> = self.tx_layers[inner_idx]
            .iter()
            .filter_map(|(key, change)| match change {
                TransactionChange::Put(stored) if is_entry_expired(stored, now_ms) => {
                    Some(key.clone())
                }
                _ => None,
            })
            .collect();

        let removed_count = expired_keys.len();

        for key in expired_keys {
            let exists_in_outer = self.key_exists_below_layer(&key, inner_idx);
            let inner_layer = &mut self.tx_layers[inner_idx];
            if exists_in_outer {
                inner_layer.insert(key, TransactionChange::Delete);
            } else {
                inner_layer.remove(&key);
            }
        }

        removed_count
    }

    pub fn begin(&mut self) {
        self.tx_layers.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let committed_layer = self
            .tx_layers
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        if let Some(parent_layer) = self.tx_layers.last_mut() {
            for (key, change) in committed_layer {
                parent_layer.insert(key, change);
            }
        } else {
            for (key, change) in committed_layer {
                match change {
                    TransactionChange::Put(stored) => {
                        self.base_entries.insert(key, stored);
                    }
                    TransactionChange::Delete => {
                        self.base_entries.remove(&key);
                    }
                }
            }
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        self.tx_layers
            .pop()
            .map(|_| ())
            .ok_or(StoreError::NoActiveTransaction)
    }

    pub fn tx_depth(&self) -> usize {
        self.tx_layers.len()
    }

    // --- Private helpers ---

    fn lookup_live_entry(&self, key: &str, now_ms: u64) -> LookupResult<'_> {
        for layer in self.tx_layers.iter().rev() {
            if let Some(change) = layer.get(key) {
                return match change {
                    TransactionChange::Put(stored) if !is_entry_expired(stored, now_ms) => {
                        LookupResult::Live(stored)
                    }
                    TransactionChange::Put(_) | TransactionChange::Delete => LookupResult::Absent,
                };
            }
        }

        match self.base_entries.get(key) {
            Some(stored) if !is_entry_expired(stored, now_ms) => LookupResult::Live(stored),
            _ => LookupResult::Absent,
        }
    }

    fn apply_delete(&mut self, key: &str) {
        if let Some(inner_layer) = self.tx_layers.last_mut() {
            inner_layer.insert(key.to_string(), TransactionChange::Delete);
        } else {
            self.base_entries.remove(key);
        }
    }

    fn key_exists_below_layer(&self, key: &str, layer_idx: usize) -> bool {
        for layer in self.tx_layers[..layer_idx].iter().rev() {
            if let Some(change) = layer.get(key) {
                return matches!(change, TransactionChange::Put(_));
            }
        }

        self.base_entries.contains_key(key)
    }

    fn scan_base_prefix(&self, prefix: &str, limit: Option<usize>, now_ms: u64) -> Vec<Entry> {
        let mut results = Vec::new();

        for (key, stored) in self.base_entries.range(prefix.to_string()..) {
            if !key.starts_with(prefix) {
                break;
            }

            if is_entry_expired(stored, now_ms) {
                continue;
            }

            results.push(Entry {
                key: key.clone(),
                value: stored.value.clone(),
                meta: stored.meta.clone(),
            });

            if let Some(max_entries) = limit {
                if results.len() >= max_entries {
                    break;
                }
            }
        }

        results
    }

    fn scan_layered_prefix(&self, prefix: &str, limit: Option<usize>, now_ms: u64) -> Vec<Entry> {
        let prefix_start = prefix.to_string();

        // Build peekable prefix-range iterators ordered from innermost tx layer to base store.
        let mut tx_iters: Vec<Peekable<std::collections::btree_map::Range<'_, String, TransactionChange>>> =
            self.tx_layers
                .iter()
                .rev()
                .map(|layer| layer.range(prefix_start.clone()..).peekable())
                .collect();

        let mut base_iter = self.base_entries.range(prefix_start..).peekable();
        let mut results = Vec::new();

        loop {
            let mut next_key: Option<&str> = None;

            for iter in &mut tx_iters {
                if let Some((key, _)) = iter.peek() {
                    if key.starts_with(prefix) {
                        next_key = match next_key {
                            Some(current_min) if current_min <= key.as_str() => Some(current_min),
                            _ => Some(key.as_str()),
                        };
                    }
                }
            }

            if let Some((key, _)) = base_iter.peek() {
                if key.starts_with(prefix) {
                    next_key = match next_key {
                        Some(current_min) if current_min <= key.as_str() => Some(current_min),
                        _ => Some(key.as_str()),
                    };
                }
            }

            let Some(min_key_ref) = next_key else {
                break;
            };
            let min_key = min_key_ref.to_string();

            // Resolve from innermost layer outward, advancing all iterators at min_key.
            let mut resolved_entry: Option<&StoredEntry> = None;
            let mut was_resolved = false;

            for iter in &mut tx_iters {
                let matches_min = iter
                    .peek()
                    .is_some_and(|(key, _)| key.as_str() == min_key.as_str());

                if matches_min {
                    let (_, change) = iter.next().expect("peeked entry must exist");
                    if !was_resolved {
                        was_resolved = true;
                        if let TransactionChange::Put(stored) = change {
                            if !is_entry_expired(stored, now_ms) {
                                resolved_entry = Some(stored);
                            }
                        }
                    }
                }
            }

            let base_matches_min = base_iter
                .peek()
                .is_some_and(|(key, _)| key.as_str() == min_key.as_str());

            if base_matches_min {
                let (_, stored) = base_iter.next().expect("peeked base entry must exist");
                if !was_resolved && !is_entry_expired(stored, now_ms) {
                    resolved_entry = Some(stored);
                }
            }

            if let Some(stored) = resolved_entry {
                results.push(Entry {
                    key: min_key,
                    value: stored.value.clone(),
                    meta: stored.meta.clone(),
                });

                if let Some(max_entries) = limit {
                    if results.len() >= max_entries {
                        break;
                    }
                }
            }
        }

        results
    }
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }

    Ok(())
}

fn is_entry_expired(entry: &StoredEntry, now_ms: u64) -> bool {
    entry
        .meta
        .expires_at_ms
        .is_some_and(|expires_at_ms| now_ms >= expires_at_ms)
}
