use std::collections::{BTreeMap, HashMap};
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Entry, EntryMeta, SetOptions, StoreError};

// Each layer remembers the state before its first change to each key.
type UndoLog = HashMap<String, Option<Entry>>;

pub struct KvStore<C: Clock> {
    clock: C,
    entries: BTreeMap<String, Entry>,
    transactions: Vec<UndoLog>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            entries: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;
        Ok(self.live_entry(key, self.clock.now_ms()).cloned())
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
        let version = self.live_entry(&key, now).map(|entry| entry.meta.version);

        if options.only_if_absent && version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && version.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected) = options.expected_version {
            check_version(&key, expected, version)?;
        }

        let meta = EntryMeta {
            version: version.unwrap_or(0) + 1,
            expires_at_ms: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        let entry = Entry {
            key: key.clone(),
            value,
            meta: meta.clone(),
        };
        if let Some(layer) = self.transactions.last_mut() {
            let previous = self.entries.insert(key.clone(), entry);
            layer.entry(key).or_insert(previous);
        } else {
            self.entries.insert(key, entry);
        }
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;
        if self.live_entry(key, self.clock.now_ms()).is_none() {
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
        let version = self
            .live_entry(key, self.clock.now_ms())
            .map(|entry| entry.meta.version);
        check_version(key, expected_version, version)?;
        self.remove_entry(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now = self.clock.now_ms();
        self.entries
            .range::<str, _>((Included(prefix), Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, entry)| is_live(entry, now))
            .take(limit.unwrap_or(usize::MAX))
            .map(|(_, entry)| entry.clone())
            .collect()
    }

    pub fn len(&self) -> usize {
        let now = self.clock.now_ms();
        self.entries
            .values()
            .filter(|entry| is_live(entry, now))
            .count()
    }

    pub fn is_empty(&self) -> bool {
        let now = self.clock.now_ms();
        !self.entries.values().any(|entry| is_live(entry, now))
    }

    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        let Some(layer) = self.transactions.last_mut() else {
            let before = self.entries.len();
            self.entries.retain(|_, entry| is_live(entry, now));
            return before - self.entries.len();
        };

        // Removing an expired write from this layer exposes its parent entry.
        let before = layer.len();
        layer.retain(|key, previous| {
            let Some(entry) = self.entries.get_mut(key) else {
                return true;
            };
            if is_live(entry, now) {
                return true;
            }
            if let Some(parent) = previous.take() {
                *entry = parent;
            } else {
                self.entries.remove(key);
            }
            false
        });
        before - layer.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(UndoLog::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let layer = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        if let Some(parent) = self.transactions.last_mut() {
            if parent.is_empty() {
                *parent = layer;
                return Ok(());
            }
            for (key, previous) in layer {
                parent.entry(key).or_insert(previous);
            }
        }
        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        let layer = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        for (key, previous) in layer {
            if let Some(entry) = previous {
                self.entries.insert(key, entry);
            } else {
                self.entries.remove(&key);
            }
        }
        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }

    fn live_entry(&self, key: &str, now: u64) -> Option<&Entry> {
        self.entries.get(key).filter(|entry| is_live(entry, now))
    }

    fn remove_entry(&mut self, key: &str) {
        let previous = self.entries.remove(key);
        if let Some(layer) = self.transactions.last_mut() {
            layer.entry(key.to_owned()).or_insert(previous);
        }
    }
}

fn is_live(entry: &Entry, now: u64) -> bool {
    match entry.meta.expires_at_ms {
        Some(deadline) => now < deadline,
        None => true,
    }
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }
    Ok(())
}

fn check_version(key: &str, expected: u64, actual: Option<u64>) -> Result<(), StoreError> {
    if actual != Some(expected) {
        return Err(StoreError::VersionMismatch {
            key: key.to_owned(),
            expected,
            actual,
        });
    }
    Ok(())
}
