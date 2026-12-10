//! The key-value store: a base map plus a stack of transaction layers.

use std::collections::{BTreeMap, BTreeSet};
use std::ops::Bound;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

#[derive(Debug, Clone)]
struct Stored {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl Stored {
    fn is_live(&self, now_ms: u64) -> bool {
        self.meta.expires_at_ms.is_none_or(|ts| now_ms < ts)
    }
}

/// Uncommitted changes of one transaction; `None` is a tombstone.
type Layer = BTreeMap<String, Option<Stored>>;

/// In-memory key-value store with TTLs, per-key versions and nested transactions.
pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, Stored>,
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
        let now = self.clock.now_ms();
        Ok(self.resolve_live(key, now).map(|s| to_entry(key, s)))
    }

    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        validate_key(&key)?;
        let now = self.clock.now_ms();
        let current = self.resolve_live(&key, now).map(|s| s.meta.version);

        if options.only_if_absent && current.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && current.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected) = options.expected_version {
            if current != Some(expected) {
                return Err(StoreError::VersionMismatch {
                    key,
                    expected,
                    actual: current,
                });
            }
        }

        let meta = EntryMeta {
            version: current.map_or(1, |v| v + 1),
            expires_at_ms: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        self.write(
            key,
            Some(Stored {
                value,
                meta: meta.clone(),
            }),
        );
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;
        let now = self.clock.now_ms();
        if self.resolve_live(key, now).is_none() {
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
        let now = self.clock.now_ms();
        let actual = self.resolve_live(key, now).map(|s| s.meta.version);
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

    /// Live entries whose key starts with `prefix`, in key order.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now = self.clock.now_ms();
        self.live_entries(prefix, now)
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, s)| to_entry(key, s))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.live_entries("", self.clock.now_ms()).count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Drops expired entries from the innermost layer (or the base store when no
    /// transaction is active) and returns how many were dropped.
    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        match self.layers.last_mut() {
            None => {
                let before = self.base.len();
                self.base.retain(|_, s| s.is_live(now));
                before - self.base.len()
            }
            Some(layer) => {
                // A tombstone keeps an expired write from re-exposing an older
                // value in an outer layer, so the visible state is unchanged.
                let mut purged = 0;
                for slot in layer.values_mut() {
                    if slot.as_ref().is_some_and(|s| !s.is_live(now)) {
                        *slot = None;
                        purged += 1;
                    }
                }
                purged
            }
        }
    }

    pub fn begin(&mut self) {
        self.layers.push(Layer::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let layer = self.layers.pop().ok_or(StoreError::NoActiveTransaction)?;
        match self.layers.last_mut() {
            Some(parent) => parent.extend(layer),
            None => {
                for (key, slot) in layer {
                    match slot {
                        Some(stored) => {
                            self.base.insert(key, stored);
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
        self.layers
            .pop()
            .map(|_| ())
            .ok_or(StoreError::NoActiveTransaction)
    }

    pub fn tx_depth(&self) -> usize {
        self.layers.len()
    }

    /// Records a write or tombstone in the innermost layer, or applies it to the base.
    fn write(&mut self, key: String, slot: Option<Stored>) {
        match (self.layers.last_mut(), slot) {
            (Some(layer), slot) => {
                layer.insert(key, slot);
            }
            (None, Some(stored)) => {
                self.base.insert(key, stored);
            }
            (None, None) => {
                self.base.remove(&key);
            }
        }
    }

    /// The innermost record of `key`, if it is a live entry.
    fn resolve_live(&self, key: &str, now: u64) -> Option<&Stored> {
        let slot = self
            .layers
            .iter()
            .rev()
            .find_map(|layer| layer.get(key))
            .map(Option::as_ref)
            .unwrap_or_else(|| self.base.get(key));
        slot.filter(|s| s.is_live(now))
    }

    /// Visible live entries with keys starting with `prefix`, in key order.
    fn live_entries<'a>(
        &'a self,
        prefix: &'a str,
        now: u64,
    ) -> impl Iterator<Item = (&'a str, &'a Stored)> + 'a {
        let mut keys: BTreeSet<&'a str> = with_prefix(&self.base, prefix).collect();
        for layer in &self.layers {
            keys.extend(with_prefix(layer, prefix));
        }
        keys.into_iter()
            .filter_map(move |key| self.resolve_live(key, now).map(|s| (key, s)))
    }
}

fn with_prefix<'a, V>(
    map: &'a BTreeMap<String, V>,
    prefix: &'a str,
) -> impl Iterator<Item = &'a str> {
    map.range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
        .map(|(key, _)| key.as_str())
        .take_while(move |key| key.starts_with(prefix))
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        Err(StoreError::EmptyKey)
    } else {
        Ok(())
    }
}

fn to_entry(key: &str, stored: &Stored) -> Entry {
    Entry {
        key: key.to_string(),
        value: stored.value.clone(),
        meta: stored.meta.clone(),
    }
}
