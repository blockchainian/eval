use std::collections::BTreeMap;
use std::ops::Bound;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

/// A stored value together with its metadata.
#[derive(Debug, Clone)]
struct Record {
    value: Vec<u8>,
    meta: EntryMeta,
}

/// Uncommitted writes of one transaction; `None` is a tombstone for a delete.
type Layer = BTreeMap<String, Option<Record>>;

/// In-memory key-value store whose reads resolve each key from the innermost
/// transaction layer outward to the committed base map.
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
        validate_key(key)?;

        let entry = self.find_live(key).map(|record| to_entry(key, record));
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

        let current_version = self.find_live(&key).map(|record| record.meta.version);
        check_set_conditions(&key, current_version, &options)?;

        let now_ms = self.clock.now_ms();
        let meta = EntryMeta {
            version: current_version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl)),
        };
        let record = Record {
            value,
            meta: meta.clone(),
        };
        self.write(key, Some(record));
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

        if self.find_live(key).is_none() {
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
        validate_key(key)?;

        let actual = self.find_live(key).map(|record| record.meta.version);
        if actual != Some(expected_version) {
            return Err(StoreError::VersionMismatch {
                key: key.to_string(),
                expected: expected_version,
                actual,
            });
        }

        self.write(key.to_string(), None);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.view_live(prefix)
            .into_iter()
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| to_entry(key, record))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.view_live("").len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Drops expired records from the innermost layer, or from the base map
    /// when no transaction is active, and returns how many were dropped.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        let Some(layer) = self.layers.last_mut() else {
            let before = self.base.len();
            self.base.retain(|_, record| !record.meta.is_expired(now_ms));
            return before - self.base.len();
        };

        // An expired write becomes a tombstone rather than being removed, so
        // that an older value in an outer layer does not become visible again.
        let mut purged = 0;
        for slot in layer.values_mut() {
            if slot
                .as_ref()
                .is_some_and(|record| record.meta.is_expired(now_ms))
            {
                *slot = None;
                purged += 1;
            }
        }
        purged
    }

    pub fn begin(&mut self) {
        self.layers.push(Layer::new());
    }

    /// Merges the innermost transaction into its parent layer, or into the
    /// base map when it is the outermost transaction.
    pub fn commit(&mut self) -> Result<(), StoreError> {
        let layer = self.layers.pop().ok_or(StoreError::NoActiveTransaction)?;

        if let Some(parent) = self.layers.last_mut() {
            parent.extend(layer);
            return Ok(());
        }

        for (key, slot) in layer {
            match slot {
                Some(record) => {
                    self.base.insert(key, record);
                }
                None => {
                    self.base.remove(&key);
                }
            }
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

    /// Resolves `key` from the innermost layer outward and returns the record
    /// only if it exists and has not expired.
    fn find_live(&self, key: &str) -> Option<&Record> {
        let record = self
            .layers
            .iter()
            .rev()
            .find_map(|layer| layer.get(key))
            .map_or_else(|| self.base.get(key), Option::as_ref)?;

        let now_ms = self.clock.now_ms();
        (!record.meta.is_expired(now_ms)).then_some(record)
    }

    /// Returns the live records whose key starts with `prefix`, in key order,
    /// with inner layers shadowing outer ones.
    fn view_live(&self, prefix: &str) -> BTreeMap<&str, &Record> {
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

        let now_ms = self.clock.now_ms();
        view.into_iter()
            .filter_map(|(key, slot)| slot.map(|record| (key, record)))
            .filter(|(_, record)| !record.meta.is_expired(now_ms))
            .collect()
    }

    /// Records a write or tombstone in the innermost layer, or applies it to
    /// the base map when no transaction is active.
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

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }
    Ok(())
}

/// Checks `SetOptions` against the version of the live key, if any, in the
/// order the specification defines.
fn check_set_conditions(
    key: &str,
    current_version: Option<u64>,
    options: &SetOptions,
) -> Result<(), StoreError> {
    if options.only_if_absent && current_version.is_some() {
        return Err(StoreError::KeyAlreadyExists {
            key: key.to_string(),
        });
    }

    if options.only_if_present && current_version.is_none() {
        return Err(StoreError::KeyNotFound {
            key: key.to_string(),
        });
    }

    if let Some(expected) = options.expected_version {
        if current_version != Some(expected) {
            return Err(StoreError::VersionMismatch {
                key: key.to_string(),
                expected,
                actual: current_version,
            });
        }
    }
    Ok(())
}

fn to_entry(key: &str, record: &Record) -> Entry {
    Entry {
        key: key.to_string(),
        value: record.value.clone(),
        meta: record.meta.clone(),
    }
}
