use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Error, SystemClock};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

impl Entry {
    fn is_live(&self, now: u64) -> bool {
        self.expires_at_ms.is_none_or(|deadline| now < deadline)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Metadata {
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

#[derive(Debug, Default, Clone, Copy)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub if_absent: bool,
    pub if_present: bool,
    pub expected_version: Option<u64>,
}

// The first change to a key in each scope saves its original entry, including
// expired entries, since the clock may move backwards after a rollback.
type UndoLog = BTreeMap<String, Option<Entry>>;

#[derive(Debug, Default)]
pub struct Store<C = SystemClock> {
    clock: C,
    entries: BTreeMap<String, Entry>,
    transactions: Vec<UndoLog>,
}

impl Store<SystemClock> {
    pub fn new() -> Self {
        Self::default()
    }
}

impl<C: Clock> Store<C> {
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

    fn lookup(&self, key: &str, now: u64) -> Result<Option<&Entry>, Error> {
        if key.is_empty() {
            return Err(Error::EmptyKey);
        }

        Ok(self.entries.get(key).filter(|entry| entry.is_live(now)))
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, Error> {
        Ok(self.lookup(key, self.clock.now_ms())?.cloned())
    }

    pub fn put(&mut self, key: &str, value: impl Into<Vec<u8>>) -> Result<Metadata, Error> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<Metadata, Error> {
        let now = self.clock.now_ms();
        let current = self.lookup(key, now)?.map(|entry| entry.version);
        if options.if_absent && current.is_some() {
            return Err(Error::KeyAlreadyExists { key: key.into() });
        }
        if options.if_present && current.is_none() {
            return Err(Error::KeyNotFound { key: key.into() });
        }
        if let Some(expected) = options.expected_version {
            check_version(key, expected, current)?;
        }

        let version = current.unwrap_or(0) + 1;
        let expires_at_ms = options.ttl_ms.map(|ttl| now.saturating_add(ttl));
        let entry = Entry {
            key: key.into(),
            value: value.into(),
            version,
            expires_at_ms,
        };
        let previous = self.entries.insert(key.into(), entry);
        self.record(key, previous);

        Ok(Metadata {
            version,
            expires_at_ms,
        })
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, Error> {
        self.delete_matching(key, None)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, Error> {
        self.delete_matching(key, Some(expected))
    }

    fn delete_matching(&mut self, key: &str, expected: Option<u64>) -> Result<bool, Error> {
        let current = self
            .lookup(key, self.clock.now_ms())?
            .map(|entry| entry.version);
        if let Some(version) = expected {
            check_version(key, version, current)?;
        }
        if current.is_none() {
            return Ok(false);
        }

        let previous = self.entries.remove(key);
        self.record(key, previous);
        Ok(true)
    }

    fn record(&mut self, key: &str, previous: Option<Entry>) {
        if let Some(log) = self.transactions.last_mut() {
            log.entry(key.into()).or_insert(previous);
        }
    }

    fn live_entries<'a>(&'a self, prefix: &'a str) -> impl Iterator<Item = &'a Entry> {
        let now = self.clock.now_ms();
        self.entries
            .range::<str, _>((Included(prefix), Unbounded))
            .map(|(_, entry)| entry)
            .take_while(move |entry| entry.key.starts_with(prefix))
            .filter(move |entry| entry.is_live(now))
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.live_entries(prefix)
            .take(limit.unwrap_or(usize::MAX))
            .cloned()
            .collect()
    }

    pub fn len(&self) -> usize {
        self.live_entries("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.live_entries("").next().is_none()
    }

    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        let before = self.entries.len();
        for (key, entry) in self.entries.extract_if(.., |_, entry| !entry.is_live(now)) {
            if let Some(log) = self.transactions.last_mut() {
                log.entry(key).or_insert(Some(entry));
            }
        }
        before - self.entries.len()
    }

    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(UndoLog::new());
    }

    pub fn commit(&mut self) -> Result<(), Error> {
        let changes = self.transactions.pop().ok_or(Error::NoActiveTransaction)?;
        if let Some(parent) = self.transactions.last_mut() {
            for (key, previous) in changes {
                parent.entry(key).or_insert(previous);
            }
        }
        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), Error> {
        let changes = self.transactions.pop().ok_or(Error::NoActiveTransaction)?;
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

fn check_version(key: &str, expected: u64, actual: Option<u64>) -> Result<(), Error> {
    if actual != Some(expected) {
        return Err(Error::VersionMismatch {
            key: key.into(),
            expected,
            actual,
        });
    }
    Ok(())
}
