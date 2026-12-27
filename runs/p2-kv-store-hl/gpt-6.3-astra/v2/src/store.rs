use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Entry, StoreError, SystemClock, WriteMetadata, WriteOptions};

// Each transaction keeps the original entry for each changed key, including absence.
type UndoLog = BTreeMap<String, Option<Entry>>;

pub struct KvStore<C = SystemClock> {
    clock: C,
    entries: BTreeMap<String, Entry>,
    transactions: Vec<UndoLog>,
}

impl Default for KvStore<SystemClock> {
    fn default() -> Self {
        Self::with_clock(SystemClock)
    }
}

impl KvStore<SystemClock> {
    pub fn new() -> Self {
        Self::default()
    }
}

impl<C: Clock> KvStore<C> {
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            entries: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    fn find_live_entry(&self, key: &str, now_ms: u64) -> Result<Option<&Entry>, StoreError> {
        if key.is_empty() {
            return Err(StoreError::EmptyKey);
        }

        Ok(self
            .entries
            .get(key)
            .filter(|entry| entry.is_live_at(now_ms)))
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        Ok(self.find_live_entry(key, self.clock.now_ms())?.cloned())
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.clock.now_ms();
        self.entries
            .range::<str, _>((Included(prefix), Unbounded))
            .map(|(_, entry)| entry)
            .take_while(|entry| entry.key.starts_with(prefix))
            .filter(|entry| entry.is_live_at(now_ms))
            .take(limit.unwrap_or(usize::MAX))
            .cloned()
            .collect()
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();
        self.entries
            .values()
            .filter(|entry| entry.is_live_at(now_ms))
            .count()
    }

    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.now_ms();
        !self.entries.values().any(|entry| entry.is_live_at(now_ms))
    }

    pub fn put(&mut self, key: &str, value: Vec<u8>) -> Result<WriteMetadata, StoreError> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: &str,
        value: Vec<u8>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, StoreError> {
        let now_ms = self.clock.now_ms();
        let version = self
            .find_live_entry(key, now_ms)?
            .map(|entry| entry.version);

        if options.only_if_absent && version.is_some() {
            return Err(StoreError::KeyAlreadyExists {
                key: key.to_owned(),
            });
        }
        if options.only_if_present && version.is_none() {
            return Err(StoreError::KeyNotFound {
                key: key.to_owned(),
            });
        }
        if let Some(expected) = options.expected_version {
            check_version(key, expected, version)?;
        }

        let metadata = WriteMetadata {
            version: version.unwrap_or(0) + 1,
            expires_at_ms: options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl)),
        };
        let entry = Entry {
            key: key.to_owned(),
            value,
            version: metadata.version,
            expires_at_ms: metadata.expires_at_ms,
        };
        let previous = self.entries.insert(key.to_owned(), entry);
        self.record_change(key, previous);
        Ok(metadata)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        if self.find_live_entry(key, self.clock.now_ms())?.is_none() {
            return Ok(false);
        }

        let previous = self.entries.remove(key);
        self.record_change(key, previous);
        Ok(true)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, StoreError> {
        let entry = self.find_live_entry(key, self.clock.now_ms())?;
        check_version(key, expected, entry.map(|entry| entry.version))?;

        let previous = self.entries.remove(key);
        self.record_change(key, previous);
        Ok(true)
    }

    fn record_change(&mut self, key: &str, previous: Option<Entry>) {
        if let Some(undo_log) = self.transactions.last_mut() {
            undo_log.entry(key.to_owned()).or_insert(previous);
        }
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();
        let previous_count = self.entries.len();

        if let Some(undo_log) = self.transactions.last() {
            // Keep the undo log intact so only rollback can restore shadowed entries.
            for key in undo_log.keys() {
                if self
                    .entries
                    .get(key)
                    .is_some_and(|entry| !entry.is_live_at(now_ms))
                {
                    self.entries.remove(key);
                }
            }
        } else {
            self.entries.retain(|_, entry| entry.is_live_at(now_ms));
        }

        previous_count - self.entries.len()
    }

    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(UndoLog::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let mut changes = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            // Merge the smaller log into the larger, keeping the parent's older entries.
            if parent.len() < changes.len() {
                std::mem::swap(parent, &mut changes);
                parent.extend(changes);
            } else {
                for (key, previous) in changes {
                    parent.entry(key).or_insert(previous);
                }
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
