use std::collections::BTreeMap;
use std::ops::Bound;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

/// A stored value with its metadata; may be expired.
#[derive(Debug, Clone)]
struct Record {
    value: Vec<u8>,
    meta: EntryMeta,
}

/// Pending changes of one transaction: `None` is a tombstone for a deleted key.
type Layer = BTreeMap<String, Option<Record>>;

/// In-memory key-value store with TTL, per-key versions and nested transactions.
pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, Record>,
    transactions: Vec<Layer>,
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

        Ok(self.find_live(key).map(|record| to_entry(key, record)))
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
        check_set_preconditions(&key, current_version, &options)?;

        let meta = EntryMeta {
            version: current_version.map_or(1, |version| version + 1),
            expires_at_ms: options
                .ttl_ms
                .map(|ttl| self.clock.now_ms().saturating_add(ttl)),
        };
        let record = Record {
            value,
            meta: meta.clone(),
        };
        match self.transactions.last_mut() {
            Some(layer) => {
                layer.insert(key, Some(record));
            }
            None => {
                self.base.insert(key, record);
            }
        }
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

        if self.find_live(key).is_none() {
            return Ok(false);
        }
        self.remove(key);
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
        self.remove(key);
        Ok(true)
    }

    /// Returns live entries whose key starts with `prefix`, in key order.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.collect_live(prefix)
            .into_iter()
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| to_entry(key, record))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.collect_live("").len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Removes expired records from the innermost layer (the base store when no
    /// transaction is active) and returns how many were removed.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        match self.transactions.last_mut() {
            Some(layer) => {
                let mut purged = 0;
                for slot in layer.values_mut() {
                    if slot
                        .as_ref()
                        .is_some_and(|record| record.meta.is_expired_at(now_ms))
                    {
                        // A tombstone keeps the expired write shadowing outer layers.
                        *slot = None;
                        purged += 1;
                    }
                }
                purged
            }
            None => {
                let before = self.base.len();
                self.base
                    .retain(|_, record| !record.meta.is_expired_at(now_ms));
                before - self.base.len()
            }
        }
    }

    pub fn begin(&mut self) {
        self.transactions.push(Layer::new());
    }

    /// Merges the innermost transaction into its parent transaction or the base store.
    pub fn commit(&mut self) -> Result<(), StoreError> {
        let layer = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        match self.transactions.last_mut() {
            Some(parent) => parent.extend(layer),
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
        self.transactions
            .pop()
            .map(|_| ())
            .ok_or(StoreError::NoActiveTransaction)
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }

    /// Resolves `key` from the innermost transaction outward and returns it if live.
    fn find_live(&self, key: &str) -> Option<&Record> {
        let record = self
            .transactions
            .iter()
            .rev()
            .find_map(|layer| layer.get(key))
            .map_or_else(|| self.base.get(key), Option::as_ref)?;

        (!record.meta.is_expired_at(self.clock.now_ms())).then_some(record)
    }

    /// Builds the merged view of live records whose key starts with `prefix`.
    fn collect_live(&self, prefix: &str) -> BTreeMap<&str, &Record> {
        let mut view: BTreeMap<&str, Option<&Record>> = with_prefix(&self.base, prefix)
            .map(|(key, record)| (key, Some(record)))
            .collect();
        for layer in &self.transactions {
            view.extend(with_prefix(layer, prefix).map(|(key, slot)| (key, slot.as_ref())));
        }

        let now_ms = self.clock.now_ms();
        view.into_iter()
            .filter_map(|(key, slot)| slot.map(|record| (key, record)))
            .filter(|(_, record)| !record.meta.is_expired_at(now_ms))
            .collect()
    }

    /// Deletes `key` from the current view: a tombstone inside a transaction,
    /// a removal from the base store otherwise.
    fn remove(&mut self, key: &str) {
        match self.transactions.last_mut() {
            Some(layer) => {
                layer.insert(key.to_string(), None);
            }
            None => {
                self.base.remove(key);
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

    match options.expected_version {
        Some(expected) if current_version != Some(expected) => Err(StoreError::VersionMismatch {
            key: key.to_string(),
            expected,
            actual: current_version,
        }),
        _ => Ok(()),
    }
}

fn with_prefix<'a, V>(
    map: &'a BTreeMap<String, V>,
    prefix: &str,
) -> impl Iterator<Item = (&'a str, &'a V)> + 'a {
    let prefix = prefix.to_owned();

    map.range::<str, _>((Bound::Included(prefix.as_str()), Bound::Unbounded))
        .take_while(move |(key, _)| key.starts_with(&prefix))
        .map(|(key, value)| (key.as_str(), value))
}

fn to_entry(key: &str, record: &Record) -> Entry {
    Entry {
        key: key.to_string(),
        value: record.value.clone(),
        meta: record.meta.clone(),
    }
}
