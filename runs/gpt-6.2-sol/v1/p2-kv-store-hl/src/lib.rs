//! An in-memory key-value store with optional expiration and nested transactions.

use std::cell::Cell;
use std::collections::BTreeMap;
use std::error::Error;
use std::fmt;
use std::ops::Bound::{Included, Unbounded};
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

impl Entry {
    fn is_expired(&self, now_ms: u64) -> bool {
        self.expires_at_ms
            .is_some_and(|expires_at| now_ms >= expires_at)
    }
}

#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct WriteMetadata {
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub enum KvError {
    EmptyKey,
    NoActiveTransaction,
    VersionMismatch {
        key: String,
        expected: u64,
        actual: Option<u64>,
    },
    KeyAlreadyExists {
        key: String,
    },
    KeyNotFound {
        key: String,
    },
}

impl fmt::Display for KvError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyKey => write!(formatter, "key must not be empty"),
            Self::NoActiveTransaction => write!(formatter, "no active transaction"),
            Self::VersionMismatch {
                key,
                expected,
                actual,
            } => match actual {
                Some(actual) => write!(
                    formatter,
                    "version mismatch for key {key:?}: expected {expected}, found {actual}"
                ),
                None => write!(
                    formatter,
                    "version mismatch for key {key:?}: expected {expected}, key is absent"
                ),
            },
            Self::KeyAlreadyExists { key } => write!(formatter, "key {key:?} already exists"),
            Self::KeyNotFound { key } => write!(formatter, "key {key:?} not found"),
        }
    }
}

impl Error for KvError {}

#[derive(Default)]
pub struct KvStore {
    entries: BTreeMap<String, Entry>,
    transactions: Vec<BTreeMap<String, Option<Entry>>>,
    manual_time_ms: Cell<Option<u64>>,
}

impl KvStore {
    /// Creates an empty store using the system clock.
    pub fn new() -> Self {
        Self::default()
    }

    /// Creates an empty store with a deterministic clock.
    pub fn with_time(now_ms: u64) -> Self {
        Self {
            manual_time_ms: Cell::new(Some(now_ms)),
            ..Self::default()
        }
    }

    pub fn now_ms(&self) -> u64 {
        self.manual_time_ms.get().unwrap_or_else(|| {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_or(0, |duration| {
                    u64::try_from(duration.as_millis()).unwrap_or(u64::MAX)
                })
        })
    }

    /// Sets the clock to a fixed timestamp.
    pub fn set_time(&self, now_ms: u64) {
        self.manual_time_ms.set(Some(now_ms));
    }

    /// Advances the clock and returns the new fixed timestamp.
    pub fn advance_time(&self, delta_ms: u64) -> u64 {
        let now_ms = self.now_ms().saturating_add(delta_ms);
        self.set_time(now_ms);
        now_ms
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        validate_key(key)?;
        Ok(self.find_live(key, self.now_ms()).cloned())
    }

    pub fn put(&mut self, key: &str, value: impl Into<Vec<u8>>) -> Result<WriteMetadata, KvError> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, KvError> {
        validate_key(key)?;

        let now_ms = self.now_ms();
        let actual = self.find_live(key, now_ms).map(|entry| entry.version);
        if options.only_if_absent && actual.is_some() {
            return Err(KvError::KeyAlreadyExists { key: key.into() });
        }
        if options.only_if_present && actual.is_none() {
            return Err(KvError::KeyNotFound { key: key.into() });
        }
        if let Some(expected) = options.expected_version {
            check_version(key, expected, actual)?;
        }

        let version = actual.map_or(1, |version| version + 1);
        let expires_at_ms = options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl));
        let entry = Entry {
            key: key.into(),
            value: value.into(),
            version,
            expires_at_ms,
        };

        if let Some(transaction) = self.transactions.last_mut() {
            transaction.insert(key.into(), Some(entry));
        } else {
            self.entries.insert(key.into(), entry);
        }

        Ok(WriteMetadata {
            version,
            expires_at_ms,
        })
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        validate_key(key)?;
        if self.find_live(key, self.now_ms()).is_none() {
            return Ok(false);
        }

        self.remove(key);
        Ok(true)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, KvError> {
        validate_key(key)?;

        let actual = self
            .find_live(key, self.now_ms())
            .map(|entry| entry.version);
        check_version(key, expected, actual)?;

        self.remove(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        self.collect_live(prefix)
            .into_values()
            .take(limit.unwrap_or(usize::MAX))
            .cloned()
            .collect()
    }

    pub fn len(&self) -> usize {
        if self.transactions.is_empty() {
            let now_ms = self.now_ms();
            return self
                .entries
                .values()
                .filter(|entry| !entry.is_expired(now_ms))
                .count();
        }

        self.collect_live("").len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Removes expired entries in the current scope and returns the number removed.
    pub fn cleanup_expired(&mut self) -> usize {
        let now_ms = self.now_ms();

        if let Some(transaction) = self.transactions.last_mut() {
            let mut removed = 0;
            for change in transaction.values_mut() {
                if change
                    .as_ref()
                    .is_some_and(|entry| entry.is_expired(now_ms))
                {
                    // Preserve the shadow over any enclosing value.
                    *change = None;
                    removed += 1;
                }
            }

            return removed;
        }

        let before = self.entries.len();
        self.entries.retain(|_, entry| !entry.is_expired(now_ms));
        before - self.entries.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    pub fn commit(&mut self) -> Result<(), KvError> {
        let transaction = self
            .transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            parent.extend(transaction);
        } else {
            for (key, change) in transaction {
                match change {
                    Some(entry) => {
                        self.entries.insert(key, entry);
                    }
                    None => {
                        self.entries.remove(&key);
                    }
                }
            }
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), KvError> {
        self.transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;
        Ok(())
    }

    fn find_live(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        let entry = self
            .transactions
            .iter()
            .rev()
            .find_map(|transaction| transaction.get(key))
            .map_or_else(|| self.entries.get(key), Option::as_ref);

        entry.filter(|entry| !entry.is_expired(now_ms))
    }

    fn remove(&mut self, key: &str) {
        if let Some(transaction) = self.transactions.last_mut() {
            transaction.insert(key.into(), None);
        } else {
            self.entries.remove(key);
        }
    }

    fn collect_live(&self, prefix: &str) -> BTreeMap<&str, &Entry> {
        let now_ms = self.now_ms();
        let range = (Included(prefix), Unbounded);
        let mut entries: BTreeMap<_, _> = self
            .entries
            .range::<str, _>(range)
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, entry)| !entry.is_expired(now_ms))
            .map(|(key, entry)| (key.as_str(), entry))
            .collect();

        for transaction in &self.transactions {
            for (key, change) in transaction
                .range::<str, _>(range)
                .take_while(|(key, _)| key.starts_with(prefix))
            {
                match change {
                    Some(entry) if !entry.is_expired(now_ms) => {
                        entries.insert(key.as_str(), entry);
                    }
                    _ => {
                        entries.remove(key.as_str());
                    }
                }
            }
        }

        entries
    }
}

fn validate_key(key: &str) -> Result<(), KvError> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }

    Ok(())
}

fn check_version(key: &str, expected: u64, actual: Option<u64>) -> Result<(), KvError> {
    if actual != Some(expected) {
        return Err(KvError::VersionMismatch {
            key: key.into(),
            expected,
            actual,
        });
    }

    Ok(())
}
