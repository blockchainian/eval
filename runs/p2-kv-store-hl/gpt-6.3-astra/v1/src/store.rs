use std::collections::{BTreeMap, HashMap};

use crate::{Clock, Entry, StoreError, SystemClock, WriteOptions};

// Each frame preserves the value before the first change to each key, including expired values.
type UndoLog = HashMap<String, Option<Entry>>;

#[derive(Default)]
pub struct KvStore<C = SystemClock> {
    clock: C,
    entries: BTreeMap<String, Entry>,
    transactions: Vec<UndoLog>,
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

    fn lookup(&self, key: &str, now: u64) -> Result<Option<&Entry>, StoreError> {
        if key.is_empty() {
            return Err(StoreError::EmptyKey);
        }

        Ok(self.entries.get(key).filter(|entry| entry.is_live(now)))
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        Ok(self.lookup(key, self.clock.now_ms())?.cloned())
    }

    pub fn put(&mut self, key: &str, value: Vec<u8>) -> Result<Entry, StoreError> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: &str,
        value: Vec<u8>,
        options: WriteOptions,
    ) -> Result<Entry, StoreError> {
        let now = self.clock.now_ms();
        let current = self.lookup(key, now)?.map(|entry| entry.version);
        options.check(key, current)?;

        let entry = Entry {
            key: key.into(),
            value,
            version: current.unwrap_or(0).saturating_add(1),
            expires_at_ms: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        let previous = self.entries.insert(key.into(), entry.clone());
        self.record_change(key, previous);
        Ok(entry)
    }

    fn record_change(&mut self, key: &str, previous: Option<Entry>) {
        if let Some(frame) = self.transactions.last_mut() {
            frame.entry(key.into()).or_insert(previous);
        }
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        self.remove(key, None)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, StoreError> {
        self.remove(key, Some(expected))
    }

    fn remove(&mut self, key: &str, expected_version: Option<u64>) -> Result<bool, StoreError> {
        let current = self
            .lookup(key, self.clock.now_ms())?
            .map(|entry| entry.version);
        WriteOptions {
            expected_version,
            ..Default::default()
        }
        .check(key, current)?;
        if current.is_none() {
            return Ok(false);
        }

        let previous = self.entries.remove(key);
        self.record_change(key, previous);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.live_entries(prefix)
            .take(limit.unwrap_or(usize::MAX))
            .cloned()
            .collect()
    }

    fn live_entries<'a>(&'a self, prefix: &'a str) -> impl Iterator<Item = &'a Entry> {
        let now = self.clock.now_ms();
        self.entries
            .range(prefix.to_owned()..)
            .map(|(_, entry)| entry)
            .take_while(move |entry| entry.key.starts_with(prefix))
            .filter(move |entry| entry.is_live(now))
    }

    pub fn len(&self) -> usize {
        self.live_entries("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.live_entries("").next().is_none()
    }

    /// Inside a transaction only entries written in that scope are eligible.
    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        let before = self.entries.len();
        if let Some(frame) = self.transactions.last() {
            for key in frame.keys() {
                if self
                    .entries
                    .get(key)
                    .is_some_and(|entry| !entry.is_live(now))
                {
                    self.entries.remove(key);
                }
            }
        } else {
            self.entries.retain(|_, entry| entry.is_live(now));
        }

        before - self.entries.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(UndoLog::new());
    }

    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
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
            if let Some(entry) = previous {
                self.entries.insert(key, entry);
            } else {
                self.entries.remove(&key);
            }
        }

        Ok(())
    }
}
