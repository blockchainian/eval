use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::conditions::validate_key;
use crate::{Clock, StoreError, SystemClock, WriteOptions};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at: Option<u64>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Metadata {
    pub version: u64,
    pub expires_at: Option<u64>,
}

struct Record {
    value: Vec<u8>,
    metadata: Metadata,
}

impl Record {
    fn is_live(&self, now: u64) -> bool {
        self.metadata.expires_at.is_none_or(|end| now < end)
    }

    fn entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            version: self.metadata.version,
            expires_at: self.metadata.expires_at,
        }
    }
}

// Each scope keeps the original record from before its first change to a key.
// None records a key that was absent when the scope began.
type UndoLog = BTreeMap<String, Option<Record>>;

pub struct Store<C = SystemClock> {
    clock: C,
    records: BTreeMap<String, Record>,
    transactions: Vec<UndoLog>,
}

impl Default for Store<SystemClock> {
    fn default() -> Self {
        Self::new()
    }
}

impl Store<SystemClock> {
    pub fn new() -> Self {
        Self::with_clock(SystemClock)
    }
}

impl<C: Clock> Store<C> {
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            records: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    fn live_record(&self, key: &str, now: u64) -> Option<&Record> {
        self.records.get(key).filter(|record| record.is_live(now))
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;
        let record = self.live_record(key, self.clock.now_ms());
        Ok(record.map(|record| record.entry(key)))
    }

    pub fn put(&mut self, key: &str, value: impl AsRef<[u8]>) -> Result<Metadata, StoreError> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: &str,
        value: impl AsRef<[u8]>,
        options: WriteOptions,
    ) -> Result<Metadata, StoreError> {
        validate_key(key)?;
        let bytes = value.as_ref();
        let now = self.clock.now_ms();
        let version = self.live_record(key, now).map(|r| r.metadata.version);
        options.check(key, version)?;

        let metadata = Metadata {
            version: version.unwrap_or(0) + 1,
            expires_at: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        let record = Record {
            value: bytes.to_vec(),
            metadata,
        };
        let previous = self.records.insert(key.to_owned(), record);
        self.remember_original(key, previous);
        Ok(metadata)
    }

    fn remember_original(&mut self, key: &str, previous: Option<Record>) {
        if let Some(scope) = self.transactions.last_mut() {
            scope.entry(key.to_owned()).or_insert(previous);
        }
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        self.remove(key, None)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, StoreError> {
        self.remove(key, Some(expected))
    }

    fn remove(&mut self, key: &str, expected_version: Option<u64>) -> Result<bool, StoreError> {
        validate_key(key)?;
        let live = self.live_record(key, self.clock.now_ms());
        let options = WriteOptions {
            expected_version,
            ..WriteOptions::default()
        };
        options.check(key, live.map(|r| r.metadata.version))?;
        if live.is_none() {
            return Ok(false);
        }

        let previous = self.records.remove(key);
        self.remember_original(key, previous);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now = self.clock.now_ms();
        self.records
            .range::<str, _>((Included(prefix), Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, record)| record.is_live(now))
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| record.entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        let now = self.clock.now_ms();
        self.records.values().filter(|r| r.is_live(now)).count()
    }

    pub fn is_empty(&self) -> bool {
        let now = self.clock.now_ms();
        !self.records.values().any(|r| r.is_live(now))
    }

    /// Purge only records written in this scope. Their originals remain available
    /// for rollback, even if the clock later moves backwards.
    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        let before = self.records.len();
        if let Some(scope) = self.transactions.last() {
            for key in scope.keys() {
                if self.records.get(key).is_some_and(|r| !r.is_live(now)) {
                    self.records.remove(key);
                }
            }
        } else {
            self.records.retain(|_, record| record.is_live(now));
        }
        before - self.records.len()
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
        let Some(parent) = self.transactions.last_mut() else {
            return Ok(());
        };

        // Move the smaller log so deep commits don't repeatedly copy the
        // accumulated changes. The parent's older originals always win.
        if parent.len() < changes.len() {
            std::mem::swap(parent, &mut changes);
            parent.extend(changes);
        } else {
            for (key, original) in changes {
                parent.entry(key).or_insert(original);
            }
        }
        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        let changes = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        for (key, original) in changes {
            if let Some(record) = original {
                self.records.insert(key, record);
            } else {
                self.records.remove(&key);
            }
        }
        Ok(())
    }
}
