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

impl Record {
    fn is_live_at(&self, now_ms: u64) -> bool {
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

/// Uncommitted changes of one transaction; `None` is a tombstone that shadows outer layers.
type Layer = BTreeMap<String, Option<Record>>;

/// In-memory key-value store with TTL, per-key versions and nested transactions.
///
/// Reads resolve each key from the innermost transaction layer outward to the base map.
/// An expired record counts as absent everywhere.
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

        Ok(self.live_record(key).map(|record| record.to_entry(key)))
    }

    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        validate_key(&key)?;

        let current_version = self.live_record(&key).map(|record| record.meta.version);
        check_set_preconditions(&key, current_version, &options)?;

        let now_ms = self.clock.now_ms();
        let meta = EntryMeta {
            version: current_version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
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
        validate_key(key)?;

        if self.live_record(key).is_none() {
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

        let actual = self.live_record(key).map(|record| record.meta.version);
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

    /// Returns live entries whose key starts with `prefix`, in key order, at most `limit` of them.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.live_view(prefix)
            .into_iter()
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| record.to_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.live_view("").len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Drops expired records from the innermost layer (or the base map outside transactions).
    ///
    /// Inside a transaction, an expired record that shadows an outer record becomes a
    /// tombstone, so purging never resurrects an outer value.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        let Some((innermost, outer_layers)) = self.layers.split_last_mut() else {
            let before = self.base.len();
            self.base.retain(|_, record| record.is_live_at(now_ms));
            return before - self.base.len();
        };

        let expired_keys: Vec<String> = innermost
            .iter()
            .filter(|(_, slot)| matches!(slot, Some(record) if !record.is_live_at(now_ms)))
            .map(|(key, _)| key.clone())
            .collect();

        for key in &expired_keys {
            let shadows_outer = self.base.contains_key(key)
                || outer_layers.iter().any(|layer| layer.contains_key(key));
            if shadows_outer {
                innermost.insert(key.clone(), None);
            } else {
                innermost.remove(key);
            }
        }

        expired_keys.len()
    }

    pub fn begin(&mut self) {
        self.layers.push(Layer::new());
    }

    /// Merges the innermost transaction into its parent layer, or into the base map at depth 1.
    pub fn commit(&mut self) -> Result<(), StoreError> {
        let layer = self.layers.pop().ok_or(StoreError::NoActiveTransaction)?;

        match self.layers.last_mut() {
            Some(parent) => {
                parent.extend(layer);
            }
            None => {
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
            }
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        self.layers.pop().ok_or(StoreError::NoActiveTransaction)?;

        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.layers.len()
    }

    /// Resolves `key` through the layers and returns its record if it is live.
    fn live_record(&self, key: &str) -> Option<&Record> {
        let resolved = self
            .layers
            .iter()
            .rev()
            .find_map(|layer| layer.get(key))
            .map(Option::as_ref)
            .unwrap_or_else(|| self.base.get(key));

        resolved.filter(|record| record.is_live_at(self.clock.now_ms()))
    }

    /// Builds the merged, key-ordered view of live records under `prefix`.
    fn live_view<'s>(&'s self, prefix: &str) -> BTreeMap<&'s str, &'s Record> {
        let mut view: BTreeMap<&str, Option<&Record>> = keys_with_prefix(&self.base, prefix)
            .map(|(key, record)| (key, Some(record)))
            .collect();

        for layer in &self.layers {
            for (key, slot) in keys_with_prefix(layer, prefix) {
                view.insert(key, slot.as_ref());
            }
        }

        let now_ms = self.clock.now_ms();
        view.into_iter()
            .filter_map(|(key, slot)| {
                slot.filter(|record| record.is_live_at(now_ms))
                    .map(|record| (key, record))
            })
            .collect()
    }

    /// Records a write or tombstone in the innermost layer, or applies it to the base map.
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

fn check_set_preconditions(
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

fn keys_with_prefix<'a, 'p, V>(
    map: &'a BTreeMap<String, V>,
    prefix: &'p str,
) -> impl Iterator<Item = (&'a str, &'a V)> + use<'a, 'p, V> {
    map.range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
        .take_while(move |(key, _)| key.starts_with(prefix))
        .map(|(key, value)| (key.as_str(), value))
}
