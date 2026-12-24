//! The key-value store and its transaction layers.

use std::collections::BTreeMap;
use std::ops::Bound;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

#[derive(Debug)]
struct Record {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl Record {
    fn is_expired(&self, now_ms: u64) -> bool {
        self.meta
            .expires_at_ms
            .is_some_and(|expires_at_ms| now_ms >= expires_at_ms)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

/// Writes made by one transaction. `None` is a tombstone for a deleted key.
type Layer = BTreeMap<String, Option<Record>>;

/// An in-memory key-value store with TTLs, versions and nested transactions.
pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, Record>,
    /// Open transactions, outermost first.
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
        check_key(key)?;

        let now_ms = self.clock.now_ms();
        let entry = self
            .find_live(key, now_ms)
            .map(|record| record.to_entry(key));
        Ok(entry)
    }

    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        check_key(&key)?;

        // Check preconditions against the visible live state.
        let now_ms = self.clock.now_ms();
        let live_version = self
            .find_live(&key, now_ms)
            .map(|record| record.meta.version);

        if options.only_if_absent && live_version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && live_version.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected) = options.expected_version {
            check_version(&key, expected, live_version)?;
        }

        // Write to the innermost view.
        let meta = EntryMeta {
            version: live_version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };
        let record = Record {
            value,
            meta: meta.clone(),
        };
        match self.layers.last_mut() {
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
        check_key(key)?;

        let now_ms = self.clock.now_ms();
        let is_live = self.find_live(key, now_ms).is_some();
        if is_live {
            self.remove(key);
        }
        Ok(is_live)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        check_key(key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self
            .find_live(key, now_ms)
            .map(|record| record.meta.version);
        check_version(key, expected_version, live_version)?;

        self.remove(key);
        Ok(true)
    }

    /// Returns live entries whose key starts with `prefix`, in key order.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.iter_live(prefix)
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| record.to_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.iter_live("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.iter_live("").next().is_none()
    }

    /// Drops expired entries from the innermost transaction, or from the base
    /// store when no transaction is open. Returns how many were dropped.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        let Some(layer) = self.layers.last_mut() else {
            let count_before = self.base.len();
            self.base.retain(|_, record| !record.is_expired(now_ms));
            return count_before - self.base.len();
        };

        // Leave a tombstone so that older values of the key stay shadowed.
        let mut purged_count = 0;
        for slot in layer.values_mut() {
            if slot
                .as_ref()
                .is_some_and(|record| record.is_expired(now_ms))
            {
                *slot = None;
                purged_count += 1;
            }
        }
        purged_count
    }

    pub fn begin(&mut self) {
        self.layers.push(Layer::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let committed = self.layers.pop().ok_or(StoreError::NoActiveTransaction)?;

        if let Some(parent) = self.layers.last_mut() {
            parent.extend(committed);
            return Ok(());
        }

        for (key, slot) in committed {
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
        self.layers.pop().ok_or(StoreError::NoActiveTransaction)?;
        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.layers.len()
    }

    /// Looks a key up from the innermost transaction outward to the base store.
    fn find_live(&self, key: &str, now_ms: u64) -> Option<&Record> {
        let record = match self.layers.iter().rev().find_map(|layer| layer.get(key)) {
            Some(slot) => slot.as_ref(),
            None => self.base.get(key),
        };
        record.filter(|record| !record.is_expired(now_ms))
    }

    /// Removes a key from the innermost view.
    fn remove(&mut self, key: &str) {
        match self.layers.last_mut() {
            Some(layer) => {
                layer.insert(key.to_owned(), None);
            }
            None => {
                self.base.remove(key);
            }
        }
    }

    /// Lazily merges the base store and all layers over the keys that start
    /// with `prefix`, yielding the live records in key order.
    fn iter_live<'a>(&'a self, prefix: &'a str) -> impl Iterator<Item = (&'a String, &'a Record)> {
        let now_ms = self.clock.now_ms();
        let from_prefix = (Bound::Included(prefix), Bound::Unbounded);

        // Sources are ordered from the base store to the innermost layer.
        let base_source: Box<dyn Iterator<Item = (&String, Option<&Record>)>> = Box::new(
            self.base
                .range::<str, _>(from_prefix)
                .map(|(key, record)| (key, Some(record))),
        );
        let layer_sources = self.layers.iter().map(|layer| {
            let source: Box<dyn Iterator<Item = (&String, Option<&Record>)>> = Box::new(
                layer
                    .range::<str, _>(from_prefix)
                    .map(|(key, slot)| (key, slot.as_ref())),
            );
            source
        });
        let mut sources: Vec<_> = std::iter::once(base_source)
            .chain(layer_sources)
            .map(Iterator::peekable)
            .collect();

        let merged = std::iter::from_fn(move || {
            let next_key = sources
                .iter_mut()
                .filter_map(|source| source.peek().map(|&(key, _)| key))
                .min()?;

            // Advance every source holding the key; the innermost one wins.
            let mut visible_record = None;
            for source in &mut sources {
                if let Some((_, record)) = source.next_if(|&(key, _)| key == next_key) {
                    visible_record = record;
                }
            }
            Some((next_key, visible_record))
        });

        merged
            .take_while(move |(key, _)| key.starts_with(prefix))
            .filter_map(move |(key, record)| {
                record
                    .filter(|record| !record.is_expired(now_ms))
                    .map(|record| (key, record))
            })
    }
}

fn check_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }
    Ok(())
}

fn check_version(key: &str, expected: u64, actual: Option<u64>) -> Result<(), StoreError> {
    if actual == Some(expected) {
        return Ok(());
    }
    Err(StoreError::VersionMismatch {
        key: key.to_owned(),
        expected,
        actual,
    })
}
