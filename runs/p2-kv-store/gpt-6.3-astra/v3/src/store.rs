use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Entry, EntryMeta, SetOptions, StoreError};

// Each layer remembers the state before its first change to each key.
// The ordered map always holds the current view, even at large nesting depths.
type UndoLog = BTreeMap<String, Option<Entry>>;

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

    fn live_entry(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        self.entries.get(key).filter(|entry| is_live(entry, now_ms))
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
        let current = self.live_entry(&key, now_ms);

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
            expires_at_ms: options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl)),
        };
        let entry = Entry {
            key: key.clone(),
            value,
            meta: meta.clone(),
        };
        let previous = self.entries.insert(key.clone(), entry);
        if let Some(log) = self.transactions.last_mut() {
            log.entry(key).or_insert(previous);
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
        let current = self.live_entry(key, self.clock.now_ms());
        check_version(key, current, expected_version)?;
        self.remove_entry(key);
        Ok(true)
    }

    fn remove_entry(&mut self, key: &str) {
        let previous = self.entries.remove(key);
        if let Some(log) = self.transactions.last_mut() {
            log.entry(key.to_owned()).or_insert(previous);
        }
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.clock.now_ms();
        self.entries
            .range::<str, _>((Included(prefix), Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, entry)| is_live(entry, now_ms))
            .take(limit.unwrap_or(usize::MAX))
            .map(|(_, entry)| entry.clone())
            .collect()
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();
        self.entries
            .values()
            .filter(|entry| is_live(entry, now_ms))
            .count()
    }

    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.now_ms();
        !self.entries.values().any(|entry| is_live(entry, now_ms))
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();
        let Some(log) = self.transactions.last_mut() else {
            let before = self.entries.len();
            self.entries.retain(|_, entry| is_live(entry, now_ms));
            return before - self.entries.len();
        };

        // Removing a write from this layer exposes the parent's entry again.
        let before = log.len();
        log.retain(|key, previous| {
            let Some(entry) = self.entries.get(key) else {
                return true; // Keep transactional deletes.
            };
            if is_live(entry, now_ms) {
                return true;
            }

            restore_entry(&mut self.entries, key.clone(), previous.take());
            false
        });
        before - log.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(UndoLog::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let changes = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        if let Some(parent) = self.transactions.last_mut() {
            for (key, previous) in changes {
                parent.entry(key).or_insert(previous);
            }
        }
        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        let changes = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        for (key, previous) in changes {
            restore_entry(&mut self.entries, key, previous);
        }
        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }
}

fn restore_entry(entries: &mut BTreeMap<String, Entry>, key: String, previous: Option<Entry>) {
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

fn is_live(entry: &Entry, now_ms: u64) -> bool {
    match entry.meta.expires_at_ms {
        Some(deadline) => now_ms < deadline,
        None => true,
    }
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
