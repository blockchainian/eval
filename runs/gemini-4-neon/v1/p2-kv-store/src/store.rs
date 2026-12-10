use std::collections::{BTreeMap, HashMap};
use std::ops::Bound;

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

fn is_expired(meta: &EntryMeta, now_ms: u64) -> bool {
    matches!(meta.expires_at_ms, Some(ts) if now_ms >= ts)
}

pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, StoredValue>,
    tx_stack: Vec<BTreeMap<String, TxOp>>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            base: BTreeMap::new(),
            tx_stack: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        if key.is_empty() {
            return Err(StoreError::EmptyKey);
        }
        let now = self.clock.now_ms();
        Ok(self.get_live_value(key, now).map(|sv| Entry {
            key: key.to_owned(),
            value: sv.value.clone(),
            meta: sv.meta.clone(),
        }))
    }

    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        if key.is_empty() {
            return Err(StoreError::EmptyKey);
        }

        let now = self.clock.now_ms();
        let current_version = self.get_live_value(&key, now).map(|sv| sv.meta.version);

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

        let version = match current_version {
            Some(v) => v + 1,
            None => 1,
        };
        let expires_at_ms = options.ttl_ms.map(|ttl| now.saturating_add(ttl));
        let meta = EntryMeta {
            version,
            expires_at_ms,
        };
        let stored = StoredValue {
            value,
            meta: meta.clone(),
        };

        if let Some(layer) = self.tx_stack.last_mut() {
            layer.insert(key, TxOp::Put(stored));
        } else {
            self.base.insert(key, stored);
        }

        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        if key.is_empty() {
            return Err(StoreError::EmptyKey);
        }

        let now = self.clock.now_ms();
        if self.get_live_value(key, now).is_none() {
            return Ok(false);
        }

        if let Some(layer) = self.tx_stack.last_mut() {
            layer.insert(key.to_owned(), TxOp::Delete);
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
        if key.is_empty() {
            return Err(StoreError::EmptyKey);
        }

        let now = self.clock.now_ms();
        let current_version = self.get_live_value(key, now).map(|sv| sv.meta.version);

        if current_version != Some(expected_version) {
            return Err(StoreError::VersionMismatch {
                key: key.to_owned(),
                expected: expected_version,
                actual: current_version,
            });
        }

        if let Some(layer) = self.tx_stack.last_mut() {
            layer.insert(key.to_owned(), TxOp::Delete);
        } else {
            self.base.remove(key);
        }

        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now = self.clock.now_ms();
        let max_items = limit.unwrap_or(usize::MAX);

        if self.tx_stack.is_empty() {
            return self
                .base
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
                .take_while(|(k, _)| k.starts_with(prefix))
                .filter(|(_, sv)| !is_expired(&sv.meta, now))
                .take(max_items)
                .map(|(k, sv)| Entry {
                    key: k.clone(),
                    value: sv.value.clone(),
                    meta: sv.meta.clone(),
                })
                .collect();
        }

        let mut merged: BTreeMap<&str, Option<&StoredValue>> = BTreeMap::new();
        for (k, sv) in self
            .base
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            .take_while(|(k, _)| k.starts_with(prefix))
        {
            merged.insert(k.as_str(), Some(sv));
        }
        for layer in &self.tx_stack {
            for (k, op) in layer
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
                .take_while(|(k, _)| k.starts_with(prefix))
            {
                match op {
                    TxOp::Put(sv) => {
                        merged.insert(k.as_str(), Some(sv));
                    }
                    TxOp::Delete => {
                        merged.insert(k.as_str(), None);
                    }
                }
            }
        }

        merged
            .into_iter()
            .filter_map(|(k, opt)| {
                let sv = opt?;
                if is_expired(&sv.meta, now) {
                    None
                } else {
                    Some(Entry {
                        key: k.to_owned(),
                        value: sv.value.clone(),
                        meta: sv.meta.clone(),
                    })
                }
            })
            .take(max_items)
            .collect()
    }

    pub fn len(&self) -> usize {
        let now = self.clock.now_ms();
        if self.tx_stack.is_empty() {
            return self
                .base
                .values()
                .filter(|sv| !is_expired(&sv.meta, now))
                .count();
        }

        let mut merged: HashMap<&str, Option<&StoredValue>> =
            HashMap::with_capacity(self.base.len());
        for (k, sv) in &self.base {
            merged.insert(k.as_str(), Some(sv));
        }
        for layer in &self.tx_stack {
            for (k, op) in layer {
                match op {
                    TxOp::Put(sv) => {
                        merged.insert(k.as_str(), Some(sv));
                    }
                    TxOp::Delete => {
                        merged.insert(k.as_str(), None);
                    }
                }
            }
        }

        merged
            .into_values()
            .filter(|opt| matches!(opt, Some(sv) if !is_expired(&sv.meta, now)))
            .count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        if let Some(last_idx) = self.tx_stack.len().checked_sub(1) {
            let expired_keys: Vec<String> = self.tx_stack[last_idx]
                .iter()
                .filter_map(|(k, op)| match op {
                    TxOp::Put(sv) if is_expired(&sv.meta, now) => Some(k.clone()),
                    _ => None,
                })
                .collect();

            let removed = expired_keys.len();
            for key in expired_keys {
                let exists_below = self.exists_in_outer_layers(&key, last_idx);
                let layer = &mut self.tx_stack[last_idx];
                if exists_below {
                    layer.insert(key, TxOp::Delete);
                } else {
                    layer.remove(&key);
                }
            }
            removed
        } else {
            let before = self.base.len();
            self.base.retain(|_, sv| !is_expired(&sv.meta, now));
            before - self.base.len()
        }
    }

    pub fn begin(&mut self) {
        self.tx_stack.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let top = self.tx_stack.pop().ok_or(StoreError::NoActiveTransaction)?;
        if let Some(parent) = self.tx_stack.last_mut() {
            for (k, op) in top {
                parent.insert(k, op);
            }
        } else {
            for (k, op) in top {
                match op {
                    TxOp::Put(sv) => {
                        self.base.insert(k, sv);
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
        self.tx_stack
            .pop()
            .map(|_| ())
            .ok_or(StoreError::NoActiveTransaction)
    }

    pub fn tx_depth(&self) -> usize {
        self.tx_stack.len()
    }

    fn get_live_value(&self, key: &str, now_ms: u64) -> Option<&StoredValue> {
        for layer in self.tx_stack.iter().rev() {
            if let Some(op) = layer.get(key) {
                return match op {
                    TxOp::Put(sv) if !is_expired(&sv.meta, now_ms) => Some(sv),
                    TxOp::Put(_) | TxOp::Delete => None,
                };
            }
        }
        self.base.get(key).filter(|sv| !is_expired(&sv.meta, now_ms))
    }

    fn exists_in_outer_layers(&self, key: &str, layer_idx: usize) -> bool {
        for layer in self.tx_stack[..layer_idx].iter().rev() {
            if let Some(op) = layer.get(key) {
                return matches!(op, TxOp::Put(_));
            }
        }
        self.base.contains_key(key)
    }
}
