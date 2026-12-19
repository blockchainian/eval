use std::collections::BTreeMap;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

#[derive(Debug, Clone)]
struct StoredValue {
    value: Vec<u8>,
    meta: EntryMeta,
}

#[derive(Debug, Clone)]
enum TxOp {
    Put(StoredValue),
    Delete,
}

#[derive(Debug)]
pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, StoredValue>,
    transactions: Vec<BTreeMap<String, TxOp>>,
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
        let entry = self.resolve_live(key, now_ms).map(|stored| Entry {
            key: key.to_string(),
            value: stored.value.clone(),
            meta: stored.meta.clone(),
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
        let current_version = self.resolve_live(&key, now_ms).map(|s| s.meta.version);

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

        let version = current_version.map_or(1, |v| v + 1);
        let expires_at_ms = options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl));
        let meta = EntryMeta {
            version,
            expires_at_ms,
        };
        let stored = StoredValue {
            value,
            meta: meta.clone(),
        };

        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key, TxOp::Put(stored));
        } else {
            self.base.insert(key, stored);
        }

        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        if self.resolve_live(key, now_ms).is_none() {
            if self.transactions.is_empty() {
                self.base.remove(key);
            }
            return Ok(false);
        }

        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key.to_string(), TxOp::Delete);
        } else {
            self.base.remove(key);
        }

        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let current_version = self.resolve_live(key, now_ms).map(|s| s.meta.version);

        if current_version != Some(expected_version) {
            return Err(StoreError::VersionMismatch {
                key: key.to_string(),
                expected: expected_version,
                actual: current_version,
            });
        }

        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key.to_string(), TxOp::Delete);
        } else {
            self.base.remove(key);
        }

        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now_ms = self.clock.now_ms();
        let max_items = limit.unwrap_or(usize::MAX);

        if self.transactions.is_empty() {
            return self
                .base
                .range(prefix.to_string()..)
                .take_while(|(k, _)| k.starts_with(prefix))
                .filter(|(_, v)| !is_expired(&v.meta, now_ms))
                .take(max_items)
                .map(|(k, v)| Entry {
                    key: k.clone(),
                    value: v.value.clone(),
                    meta: v.meta.clone(),
                })
                .collect();
        }

        let merged = self.build_merged_view(prefix);

        merged
            .into_iter()
            .filter(|(_, v)| !is_expired(&v.meta, now_ms))
            .take(max_items)
            .map(|(k, v)| Entry {
                key: k.to_string(),
                value: v.value.clone(),
                meta: v.meta.clone(),
            })
            .collect()
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            return self
                .base
                .values()
                .filter(|v| !is_expired(&v.meta, now_ms))
                .count();
        }

        self.build_merged_view("")
            .into_values()
            .filter(|v| !is_expired(&v.meta, now_ms))
            .count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            let before = self.base.len();
            self.base.retain(|_, v| !is_expired(&v.meta, now_ms));
            return before - self.base.len();
        }

        let last_idx = self.transactions.len() - 1;
        let expired_keys: Vec<String> = self.transactions[last_idx]
            .iter()
            .filter_map(|(k, op)| match op {
                TxOp::Put(stored) if is_expired(&stored.meta, now_ms) => Some(k.clone()),
                _ => None,
            })
            .collect();

        let removed = expired_keys.len();

        for key in expired_keys {
            let exists_in_outer = self.key_exists_below(last_idx, &key);
            let layer = &mut self.transactions[last_idx];
            if exists_in_outer {
                layer.insert(key, TxOp::Delete);
            } else {
                layer.remove(&key);
            }
        }

        removed
    }

    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let layer = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            for (k, op) in layer {
                parent.insert(k, op);
            }
        } else {
            for (k, op) in layer {
                match op {
                    TxOp::Put(stored) => {
                        self.base.insert(k, stored);
                    }
                    TxOp::Delete => {
                        self.base.remove(&k);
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

    fn resolve_live(&self, key: &str, now_ms: u64) -> Option<&StoredValue> {
        for layer in self.transactions.iter().rev() {
            if let Some(op) = layer.get(key) {
                return match op {
                    TxOp::Put(stored) if !is_expired(&stored.meta, now_ms) => Some(stored),
                    TxOp::Put(_) | TxOp::Delete => None,
                };
            }
        }

        self.base
            .get(key)
            .filter(|stored| !is_expired(&stored.meta, now_ms))
    }

    fn key_exists_below(&self, layer_idx: usize, key: &str) -> bool {
        for layer in self.transactions[..layer_idx].iter().rev() {
            if let Some(op) = layer.get(key) {
                return matches!(op, TxOp::Put(_));
            }
        }

        self.base.contains_key(key)
    }

    fn build_merged_view(&self, prefix: &str) -> BTreeMap<&str, &StoredValue> {
        let mut merged: BTreeMap<&str, &StoredValue> = self
            .base
            .range(prefix.to_string()..)
            .take_while(|(k, _)| k.starts_with(prefix))
            .map(|(k, v)| (k.as_str(), v))
            .collect();

        for layer in &self.transactions {
            for (k, op) in layer
                .range(prefix.to_string()..)
                .take_while(|(k, _)| k.starts_with(prefix))
            {
                match op {
                    TxOp::Put(stored) => {
                        merged.insert(k.as_str(), stored);
                    }
                    TxOp::Delete => {
                        merged.remove(k.as_str());
                    }
                }
            }
        }

        merged
    }
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }
    Ok(())
}

fn is_expired(meta: &EntryMeta, now_ms: u64) -> bool {
    matches!(meta.expires_at_ms, Some(expires_at) if now_ms >= expires_at)
}
