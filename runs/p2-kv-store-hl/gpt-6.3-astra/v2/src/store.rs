use crate::{Clock, Error, SystemClock};
use std::collections::BTreeMap;

#[derive(Clone, Debug, PartialEq, Eq)]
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

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Metadata {
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

#[derive(Clone, Copy, Debug, Default)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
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

// Each scope saves the original value once, including absence and expired values.
type UndoLog = BTreeMap<String, Option<Entry>>;

#[derive(Default)]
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

    pub fn get(&self, key: &str) -> Result<Option<&Entry>, Error> {
        self.get_at(key, self.clock.now_ms())
    }

    fn get_at(&self, key: &str, now: u64) -> Result<Option<&Entry>, Error> {
        if key.is_empty() {
            return Err(Error::EmptyKey);
        }

        Ok(self.entries.get(key).filter(|entry| entry.is_live(now)))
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
        let actual = self.get_at(key, now)?.map(|entry| entry.version);

        if options.only_if_absent && actual.is_some() {
            return Err(Error::KeyAlreadyExists { key: key.into() });
        }
        if options.only_if_present && actual.is_none() {
            return Err(Error::KeyNotFound { key: key.into() });
        }
        if let Some(expected) = options.expected_version {
            check_version(key, expected, actual)?;
        }

        let version = actual.unwrap_or(0) + 1;
        let expires_at_ms = options.ttl_ms.map(|ttl| now.saturating_add(ttl));
        let entry = Entry {
            key: key.into(),
            value: value.into(),
            version,
            expires_at_ms,
        };
        let previous = self.entries.insert(key.into(), entry);
        self.record_change(key, previous);

        Ok(Metadata {
            version,
            expires_at_ms,
        })
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, Error> {
        self.delete_checked(key, None)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, Error> {
        self.delete_checked(key, Some(expected))
    }

    fn delete_checked(&mut self, key: &str, expected: Option<u64>) -> Result<bool, Error> {
        let actual = self.get(key)?.map(|entry| entry.version);
        if let Some(version) = expected {
            check_version(key, version, actual)?;
        }
        if actual.is_none() {
            return Ok(false);
        }

        let previous = self.entries.remove(key);
        self.record_change(key, previous);
        Ok(true)
    }

    fn record_change(&mut self, key: &str, previous: Option<Entry>) {
        if let Some(log) = self.transactions.last_mut() {
            log.entry(key.into()).or_insert(previous);
        }
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now = self.clock.now_ms();
        self.entries
            .range::<str, _>((
                std::ops::Bound::Included(prefix),
                std::ops::Bound::Unbounded,
            ))
            .take_while(|(key, _)| key.starts_with(prefix))
            .map(|(_, entry)| entry)
            .filter(|entry| entry.is_live(now))
            .take(limit.unwrap_or(usize::MAX))
            .cloned()
            .collect()
    }

    fn live_entries(&self) -> impl Iterator<Item = &Entry> {
        let now = self.clock.now_ms();
        self.entries
            .values()
            .filter(move |entry| entry.is_live(now))
    }

    pub fn len(&self) -> usize {
        self.live_entries().count()
    }

    pub fn is_empty(&self) -> bool {
        self.live_entries().next().is_none()
    }

    /// Remove expired values written in this scope, preserving rollback history.
    pub fn cleanup_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        let before = self.entries.len();

        if let Some(log) = self.transactions.last() {
            for key in log.keys() {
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

    pub fn commit(&mut self) -> Result<(), Error> {
        let log = self.transactions.pop().ok_or(Error::NoActiveTransaction)?;
        if let Some(parent) = self.transactions.last_mut() {
            for (key, original) in log {
                parent.entry(key).or_insert(original);
            }
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), Error> {
        let log = self.transactions.pop().ok_or(Error::NoActiveTransaction)?;
        for (key, original) in log {
            match original {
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
