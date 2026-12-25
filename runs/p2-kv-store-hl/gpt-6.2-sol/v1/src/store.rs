use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::clock::Clock;
use crate::StoreError;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at: Option<u64>,
}

impl Entry {
    fn is_live_at(&self, now_ms: u64) -> bool {
        self.expires_at.is_none_or(|expires_at| now_ms < expires_at)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WriteMetadata {
    pub version: u64,
    pub expires_at: Option<u64>,
}

#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

/// An in-memory store whose active transaction is visible to every operation.
#[derive(Default)]
pub struct KvStore {
    entries: BTreeMap<String, Entry>,
    // Each frame records a key's original entry on the first change in that frame.
    undo_frames: Vec<BTreeMap<String, Option<Entry>>>,
    clock: Clock,
}

impl KvStore {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn with_manual_clock(timestamp_ms: u64) -> Self {
        let store = Self::new();
        store.set_time(timestamp_ms);
        store
    }

    pub fn now_ms(&self) -> u64 {
        self.clock.now_ms()
    }

    /// Switches to manual time at the given Unix epoch timestamp in milliseconds.
    pub fn set_time(&self, timestamp_ms: u64) {
        self.clock.set_time(timestamp_ms);
    }

    /// Switches to manual time and advances from the current timestamp.
    pub fn advance_time(&self, elapsed_ms: u64) -> u64 {
        self.clock.advance_time(elapsed_ms)
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;
        Ok(self.live_entry(key, self.now_ms()).cloned())
    }

    pub fn put(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
    ) -> Result<WriteMetadata, StoreError> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, StoreError> {
        let key = key.into();
        validate_key(&key)?;
        let value = value.into();

        let now_ms = self.now_ms();
        let actual_version = self.live_entry(&key, now_ms).map(|entry| entry.version);
        if options.only_if_absent && actual_version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && actual_version.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected) = options.expected_version {
            check_version(&key, expected, actual_version)?;
        }

        let version = actual_version.map_or(1, |version| version + 1);
        let expires_at = options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms));
        let entry = Entry {
            key: key.clone(),
            value,
            version,
            expires_at,
        };
        let previous = self.entries.insert(key.clone(), entry);
        self.record_change(key, previous);
        Ok(WriteMetadata {
            version,
            expires_at,
        })
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;
        if self.live_entry(key, self.now_ms()).is_none() {
            return Ok(false);
        }

        self.remove_live_key(key);
        Ok(true)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, StoreError> {
        validate_key(key)?;
        let actual_version = self
            .live_entry(key, self.now_ms())
            .map(|entry| entry.version);
        check_version(key, expected, actual_version)?;

        self.remove_live_key(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.now_ms();
        self.entries
            .range::<str, _>((Included(prefix), Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, entry)| entry.is_live_at(now_ms))
            .take(limit.unwrap_or(usize::MAX))
            .map(|(_, entry)| entry.clone())
            .collect()
    }

    pub fn len(&self) -> usize {
        let now_ms = self.now_ms();
        self.entries
            .values()
            .filter(|entry| entry.is_live_at(now_ms))
            .count()
    }

    pub fn is_empty(&self) -> bool {
        let now_ms = self.now_ms();
        !self.entries.values().any(|entry| entry.is_live_at(now_ms))
    }

    /// Removes expired entries written in the active scope.
    pub fn cleanup_expired(&mut self) -> usize {
        let now_ms = self.now_ms();
        let before = self.entries.len();
        if let Some(frame) = self.undo_frames.last() {
            for key in frame.keys() {
                if self
                    .entries
                    .get(key)
                    .is_some_and(|entry| !entry.is_live_at(now_ms))
                {
                    // Keep the undo record so rollback can restore the outer entry.
                    self.entries.remove(key);
                }
            }
        } else {
            self.entries.retain(|_, entry| entry.is_live_at(now_ms));
        }
        before - self.entries.len()
    }

    pub fn begin(&mut self) {
        self.undo_frames.push(BTreeMap::new());
    }

    pub fn transaction_depth(&self) -> usize {
        self.undo_frames.len()
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let frame = self
            .undo_frames
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        if let Some(parent) = self.undo_frames.last_mut() {
            for (key, previous) in frame {
                parent.entry(key).or_insert(previous);
            }
        }
        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        let frame = self
            .undo_frames
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        for (key, previous) in frame {
            match previous {
                Some(entry) => {
                    self.entries.insert(key, entry);
                }
                None => {
                    self.entries.remove(&key);
                }
            }
        }
        Ok(())
    }

    fn live_entry(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        self.entries
            .get(key)
            .filter(|entry| entry.is_live_at(now_ms))
    }

    fn remove_live_key(&mut self, key: &str) {
        if let Some((key, entry)) = self.entries.remove_entry(key) {
            self.record_change(key, Some(entry));
        }
    }

    fn record_change(&mut self, key: String, previous: Option<Entry>) {
        if let Some(frame) = self.undo_frames.last_mut() {
            frame.entry(key).or_insert(previous);
        }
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
