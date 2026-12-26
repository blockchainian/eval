use std::collections::{BTreeMap, HashMap};
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Entry, EntryMeta, SetOptions, StoreError};

// The first change to a key saves its parent state, including absence.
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
        let current = self.live_entry(&key, now);

        if options.only_if_absent && current.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && current.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected) = options.expected_version {
            check_version(&key, current, expected)?;
        }

        let meta = EntryMeta {
            version: current.map_or(1, |entry| entry.meta.version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        let entry = Entry {
            key: key.clone(),
            value,
            meta: meta.clone(),
        };
        let previous = self.entries.insert(key.clone(), entry);
        self.record_change(key, previous);
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;
        if self.live_entry(key, self.clock.now_ms()).is_none() {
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
        let current = self.live_entry(key, self.clock.now_ms());
        check_version(key, current, expected_version)?;
        self.remove(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now = self.clock.now_ms();
        self.entries
            .range::<str, _>((Included(prefix), Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .map(|(_, entry)| entry)
            .filter(|entry| !entry.expired_at(now))
            .take(limit.unwrap_or(usize::MAX))
            .cloned()
            .collect()
    }

    pub fn len(&self) -> usize {
        let now = self.clock.now_ms();
        self.entries
            .values()
            .filter(|entry| !entry.expired_at(now))
            .count()
    }

    pub fn is_empty(&self) -> bool {
        let now = self.clock.now_ms();
        self.entries.values().all(|entry| entry.expired_at(now))
    }

    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        let Some(layer) = self.transactions.last_mut() else {
            let before = self.entries.len();
            self.entries.retain(|_, entry| !entry.expired_at(now));
            return before - self.entries.len();
        };

        // Removing a write from this layer exposes the parent's entry again.
        let before = layer.len();
        layer.retain(|key, previous| {
            if self
                .entries
                .get(key)
                .is_some_and(|entry| entry.expired_at(now))
            {
                restore(&mut self.entries, key.clone(), previous.take());
                return false;
            }
            true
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
            // The earliest saved state wins if both layers changed this key.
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
            restore(&mut self.entries, key, previous);
        }
        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }

    fn live_entry(&self, key: &str, now: u64) -> Option<&Entry> {
        self.entries.get(key).filter(|entry| !entry.expired_at(now))
    }

    fn remove(&mut self, key: &str) {
        if let Some((key, previous)) = self.entries.remove_entry(key) {
            self.record_change(key, Some(previous));
        }
    }

    fn record_change(&mut self, key: String, previous: Option<Entry>) {
        if let Some(layer) = self.transactions.last_mut() {
            layer.entry(key).or_insert(previous);
        }
    }
}

impl Entry {
    fn expired_at(&self, now: u64) -> bool {
        self.meta.expires_at_ms.is_some_and(|expiry| now >= expiry)
    }
}

fn restore(entries: &mut BTreeMap<String, Entry>, key: String, previous: Option<Entry>) {
    match previous {
        Some(entry) => {
            entries.insert(key, entry);
        }
        None => {
            entries.remove(&key);
        }
    }
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }
    Ok(())
}

fn check_version(key: &str, current: Option<&Entry>, expected: u64) -> Result<(), StoreError> {
    let actual = current.map(|entry| entry.meta.version);
    if actual != Some(expected) {
        return Err(StoreError::VersionMismatch {
            key: key.to_owned(),
            expected,
            actual,
        });
    }
    Ok(())
}
