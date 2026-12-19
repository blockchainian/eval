use std::collections::BTreeMap;
use std::ops::Bound;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

#[derive(Debug, Clone)]
struct StoredValue {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl StoredValue {
    fn is_expired(&self, now_ms: u64) -> bool {
        match self.meta.expires_at_ms {
            Some(expires_at_ms) => now_ms >= expires_at_ms,
            None => false,
        }
    }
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
    tx_layers: Vec<BTreeMap<String, TxOp>>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            base: BTreeMap::new(),
            tx_layers: Vec::new(),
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
        let existing_version = self.resolve_live(&key, now_ms).map(|v| v.meta.version);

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

        let version = existing_version.map_or(1, |v| v + 1);
        let expires_at_ms = options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl));
        let meta = EntryMeta {
            version,
            expires_at_ms,
        };
        let stored = StoredValue {
            value,
            meta: meta.clone(),
        };

        self.write_entry(key, stored);

        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        if self.resolve_live(key, now_ms).is_none() {
            return Ok(false);
        }

        self.remove_entry(key);

        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let actual = self.resolve_live(key, now_ms).map(|v| v.meta.version);

        if actual != Some(expected_version) {
            return Err(StoreError::VersionMismatch {
                key: key.to_string(),
                expected: expected_version,
                actual,
            });
        }

        self.remove_entry(key);

        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now_ms = self.clock.now_ms();
        let max_items = limit.unwrap_or(usize::MAX);

        if self.tx_layers.is_empty() {
            return self
                .base
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
                .take_while(|(k, _)| k.starts_with(prefix))
                .filter(|(_, v)| !v.is_expired(now_ms))
                .take(max_items)
                .map(|(k, v)| Entry {
                    key: k.clone(),
                    value: v.value.clone(),
                    meta: v.meta.clone(),
                })
                .collect();
        }

        let merged = self.collect_prefix_view(prefix);

        merged
            .into_iter()
            .filter_map(|(k, opt)| {
                let stored = opt?;
                if stored.is_expired(now_ms) {
                    return None;
                }

                Some(Entry {
                    key: k.to_string(),
                    value: stored.value.clone(),
                    meta: stored.meta.clone(),
                })
            })
            .take(max_items)
            .collect()
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.tx_layers.is_empty() {
            return self
                .base
                .values()
                .filter(|v| !v.is_expired(now_ms))
                .count();
        }

        let merged = self.collect_prefix_view("");

        merged
            .into_values()
            .filter(|opt| matches!(opt, Some(v) if !v.is_expired(now_ms)))
            .count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if let Some(layer) = self.tx_layers.last_mut() {
            let before = layer.len();
            layer.retain(|_, op| match op {
                TxOp::Put(v) => !v.is_expired(now_ms),
                TxOp::Delete => true,
            });

            return before - layer.len();
        }

        let before = self.base.len();
        self.base.retain(|_, v| !v.is_expired(now_ms));

        before - self.base.len()
    }

    pub fn begin(&mut self) {
        self.tx_layers.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let Some(inner) = self.tx_layers.pop() else {
            return Err(StoreError::NoActiveTransaction);
        };

        if let Some(parent) = self.tx_layers.last_mut() {
            for (key, op) in inner {
                parent.insert(key, op);
            }
        } else {
            for (key, op) in inner {
                match op {
                    TxOp::Put(stored) => {
                        self.base.insert(key, stored);
                    }
                    TxOp::Delete => {
                        self.base.remove(&key);
                    }
                }
            }
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        if self.tx_layers.pop().is_none() {
            return Err(StoreError::NoActiveTransaction);
        }

        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.tx_layers.len()
    }

    fn resolve_live(&self, key: &str, now_ms: u64) -> Option<&StoredValue> {
        for layer in self.tx_layers.iter().rev() {
            if let Some(op) = layer.get(key) {
                return match op {
                    TxOp::Put(stored) if !stored.is_expired(now_ms) => Some(stored),
                    TxOp::Put(_) | TxOp::Delete => None,
                };
            }
        }

        match self.base.get(key) {
            Some(stored) if !stored.is_expired(now_ms) => Some(stored),
            _ => None,
        }
    }

    fn write_entry(&mut self, key: String, stored: StoredValue) {
        if let Some(layer) = self.tx_layers.last_mut() {
            layer.insert(key, TxOp::Put(stored));
        } else {
            self.base.insert(key, stored);
        }
    }

    fn remove_entry(&mut self, key: &str) {
        if let Some(layer) = self.tx_layers.last_mut() {
            layer.insert(key.to_string(), TxOp::Delete);
        } else {
            self.base.remove(key);
        }
    }

    fn collect_prefix_view(&self, prefix: &str) -> BTreeMap<&str, Option<&StoredValue>> {
        let mut merged: BTreeMap<&str, Option<&StoredValue>> = BTreeMap::new();

        for (key, stored) in self
            .base
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            .take_while(|(k, _)| k.starts_with(prefix))
        {
            merged.insert(key.as_str(), Some(stored));
        }

        for layer in &self.tx_layers {
            for (key, op) in layer
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
                .take_while(|(k, _)| k.starts_with(prefix))
            {
                match op {
                    TxOp::Put(stored) => {
                        merged.insert(key.as_str(), Some(stored));
                    }
                    TxOp::Delete => {
                        merged.insert(key.as_str(), None);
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
