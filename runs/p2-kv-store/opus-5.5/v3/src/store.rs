use std::collections::BTreeMap;
use std::ops::Bound;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

/// A stored value with its metadata; the key lives in the owning map.
#[derive(Debug, Clone)]
struct Record {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl Record {
    fn is_live(&self, now_ms: u64) -> bool {
        match self.meta.expires_at_ms {
            Some(expires_at_ms) => now_ms < expires_at_ms,
            None => true,
        }
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_string(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

/// Writes made inside one transaction; `None` is a tombstone for a delete.
type Layer = BTreeMap<String, Option<Record>>;

/// In-memory key-value store with TTL, per-key versions and nested
/// transactions. Reads resolve each key from the innermost transaction layer
/// outward to the base store.
pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, Record>,
    layers: Vec<Layer>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            base: BTreeMap::new(),
            layers: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        if key.is_empty() {
            return Err(StoreError::EmptyKey);
        }

        let now_ms = self.clock.now_ms();
        Ok(self
            .find_live(key, now_ms)
            .map(|record| record.to_entry(key)))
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

        let now_ms = self.clock.now_ms();
        let current_version = self
            .find_live(&key, now_ms)
            .map(|record| record.meta.version);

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

        let meta = EntryMeta {
            version: current_version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl)),
        };
        self.write(
            key,
            Some(Record {
                value,
                meta: meta.clone(),
            }),
        );
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        if key.is_empty() {
            return Err(StoreError::EmptyKey);
        }

        let now_ms = self.clock.now_ms();
        if self.find_live(key, now_ms).is_none() {
            return Ok(false);
        }

        self.write(key.to_string(), None);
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

        let now_ms = self.clock.now_ms();
        let current_version = self
            .find_live(key, now_ms)
            .map(|record| record.meta.version);
        if current_version != Some(expected_version) {
            return Err(StoreError::VersionMismatch {
                key: key.to_string(),
                expected: expected_version,
                actual: current_version,
            });
        }

        self.write(key.to_string(), None);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.clock.now_ms();
        self.collect_live(prefix, now_ms)
            .into_iter()
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| record.to_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();
        self.collect_live("", now_ms).len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Removes expired records from the innermost layer, or from the base
    /// store when no transaction is active, and returns how many were removed.
    ///
    /// Inside a transaction an expired record is replaced by a tombstone so it
    /// keeps shadowing outer layers and the visible state does not change.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        let Some(layer) = self.layers.last_mut() else {
            let before = self.base.len();
            self.base.retain(|_, record| record.is_live(now_ms));
            return before - self.base.len();
        };

        let mut removed = 0;
        for slot in layer.values_mut() {
            let expired = matches!(slot, Some(record) if !record.is_live(now_ms));
            if expired {
                *slot = None;
                removed += 1;
            }
        }
        removed
    }

    pub fn begin(&mut self) {
        self.layers.push(Layer::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let layer = self.layers.pop().ok_or(StoreError::NoActiveTransaction)?;

        // With the layer popped, `write` targets the parent layer or the base.
        for (key, slot) in layer {
            self.write(key, slot);
        }
        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        self.layers
            .pop()
            .map(|_| ())
            .ok_or(StoreError::NoActiveTransaction)
    }

    pub fn tx_depth(&self) -> usize {
        self.layers.len()
    }

    /// Resolves `key` from the innermost layer outward; the first layer that
    /// mentions the key decides, and expired records count as absent.
    fn find_live(&self, key: &str, now_ms: u64) -> Option<&Record> {
        let found = self
            .layers
            .iter()
            .rev()
            .find_map(|layer| layer.get(key))
            .map_or_else(|| self.base.get(key), Option::as_ref);

        found.filter(|record| record.is_live(now_ms))
    }

    /// Returns the live records whose key starts with `prefix`, in key order,
    /// with each layer overriding the layers and base store beneath it.
    fn collect_live(&self, prefix: &str, now_ms: u64) -> BTreeMap<&str, &Record> {
        let mut view: BTreeMap<&str, Option<&Record>> = self
            .base
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .map(|(key, record)| (key.as_str(), Some(record)))
            .collect();

        for layer in &self.layers {
            let matching = layer
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
                .take_while(|(key, _)| key.starts_with(prefix));
            for (key, slot) in matching {
                view.insert(key.as_str(), slot.as_ref());
            }
        }

        view.into_iter()
            .filter_map(|(key, slot)| {
                slot.filter(|record| record.is_live(now_ms))
                    .map(|record| (key, record))
            })
            .collect()
    }

    /// Records a write in the innermost layer, or applies it to the base store
    /// when no transaction is active. `None` deletes the key.
    fn write(&mut self, key: String, slot: Option<Record>) {
        if let Some(layer) = self.layers.last_mut() {
            layer.insert(key, slot);
            return;
        }

        match slot {
            Some(record) => {
                self.base.insert(key, record);
            }
            None => {
                self.base.remove(&key);
            }
        }
    }
}
