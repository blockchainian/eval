use std::collections::BTreeMap;
use std::error::Error;
use std::fmt;
use std::ops::Bound::{Included, Unbounded};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

/// A clock whose clones share a controllable Unix timestamp in milliseconds.
#[derive(Clone, Debug)]
pub struct ManualClock {
    time_ms: Arc<AtomicU64>,
}

impl ManualClock {
    pub fn new(time_ms: u64) -> Self {
        Self {
            time_ms: Arc::new(AtomicU64::new(time_ms)),
        }
    }

    pub fn now_ms(&self) -> u64 {
        self.time_ms.load(Ordering::Relaxed)
    }

    pub fn set(&self, time_ms: u64) {
        self.time_ms.store(time_ms, Ordering::Relaxed);
    }

    /// Advances the clock and returns the resulting timestamp.
    pub fn advance(&self, elapsed_ms: u64) -> u64 {
        let previous = self
            .time_ms
            .fetch_update(Ordering::Relaxed, Ordering::Relaxed, |time_ms| {
                Some(time_ms.saturating_add(elapsed_ms))
            })
            .expect("the update closure always supplies a timestamp");

        previous.saturating_add(elapsed_ms)
    }
}

/// An owned snapshot of a live entry.
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at_ms: Option<u64>,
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
pub enum StoreError {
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

impl fmt::Display for StoreError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyKey => write!(formatter, "key must not be empty"),
            Self::NoActiveTransaction => write!(formatter, "no active transaction"),
            Self::VersionMismatch {
                key,
                expected,
                actual: Some(actual),
            } => write!(
                formatter,
                "version mismatch for key {key:?}: expected {expected}, found {actual}"
            ),
            Self::VersionMismatch {
                key,
                expected,
                actual: None,
            } => write!(
                formatter,
                "version mismatch for key {key:?}: expected {expected}, key has no live version"
            ),
            Self::KeyAlreadyExists { key } => write!(formatter, "key {key:?} already exists"),
            Self::KeyNotFound { key } => write!(formatter, "key {key:?} not found"),
        }
    }
}

impl Error for StoreError {}

#[derive(Debug)]
struct StoredEntry {
    value: Vec<u8>,
    metadata: WriteMetadata,
}

impl StoredEntry {
    fn is_expired(&self, now_ms: u64) -> bool {
        self.metadata
            .expires_at_ms
            .is_some_and(|expires_at_ms| now_ms >= expires_at_ms)
    }

    fn copy_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            version: self.metadata.version,
            expires_at_ms: self.metadata.expires_at_ms,
        }
    }
}

/// An in-memory store with a stack of transactional changes.
/// A transaction's `None` change represents a deletion that shadows outer scopes.
#[derive(Debug, Default)]
pub struct KvStore {
    entries: BTreeMap<String, StoredEntry>,
    transactions: Vec<BTreeMap<String, Option<StoredEntry>>>,
    clock: Option<ManualClock>,
}

impl KvStore {
    /// Creates an empty store using the system clock.
    pub fn new() -> Self {
        Self::default()
    }

    /// Creates an empty store using the supplied controllable clock.
    pub fn with_clock(clock: ManualClock) -> Self {
        Self {
            clock: Some(clock),
            ..Self::default()
        }
    }

    pub fn now_ms(&self) -> u64 {
        match &self.clock {
            Some(clock) => clock.now_ms(),
            None => SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_or(0, |duration| {
                    u64::try_from(duration.as_millis()).unwrap_or(u64::MAX)
                }),
        }
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;

        Ok(self
            .live_entry(key, self.now_ms())
            .map(|entry| entry.copy_entry(key)))
    }

    pub fn set(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
    ) -> Result<WriteMetadata, StoreError> {
        self.set_with_options(key, value, WriteOptions::default())
    }

    pub fn set_with_options(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, StoreError> {
        validate_key(key)?;

        let now_ms = self.now_ms();
        let actual = self
            .live_entry(key, now_ms)
            .map(|entry| entry.metadata.version);

        if options.only_if_absent && actual.is_some() {
            return Err(StoreError::KeyAlreadyExists {
                key: key.to_owned(),
            });
        }

        if options.only_if_present && actual.is_none() {
            return Err(StoreError::KeyNotFound {
                key: key.to_owned(),
            });
        }

        if let Some(expected) = options.expected_version {
            require_version(key, expected, actual)?;
        }

        let metadata = WriteMetadata {
            version: actual.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };

        self.apply(
            key.to_owned(),
            Some(StoredEntry {
                value: value.into(),
                metadata,
            }),
        );

        Ok(metadata)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

        if self.live_entry(key, self.now_ms()).is_none() {
            return Ok(false);
        }

        self.apply(key.to_owned(), None);
        Ok(true)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, StoreError> {
        validate_key(key)?;

        let actual = self
            .live_entry(key, self.now_ms())
            .map(|entry| entry.metadata.version);
        require_version(key, expected, actual)?;

        self.apply(key.to_owned(), None);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        self.visible_prefix(prefix)
            .into_iter()
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, entry)| entry.copy_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.visible_prefix("").len()
    }

    pub fn is_empty(&self) -> bool {
        self.visible_prefix("").is_empty()
    }

    /// Removes expired entries written in the current scope.
    pub fn cleanup_expired(&mut self) -> usize {
        let now_ms = self.now_ms();

        if let Some(transaction) = self.transactions.last_mut() {
            let mut removed = 0;

            for change in transaction.values_mut() {
                if change
                    .as_ref()
                    .is_some_and(|entry| entry.is_expired(now_ms))
                {
                    // Keep the deletion so cleanup cannot reveal an older value.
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

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let changes = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        for (key, entry) in changes {
            self.apply(key, entry);
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        self.transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        Ok(())
    }

    fn live_entry(&self, key: &str, now_ms: u64) -> Option<&StoredEntry> {
        let change = self
            .transactions
            .iter()
            .rev()
            .find_map(|transaction| transaction.get(key));

        let entry = match change {
            Some(entry) => entry.as_ref(),
            None => self.entries.get(key),
        };

        entry.filter(|entry| !entry.is_expired(now_ms))
    }

    fn visible_prefix(&self, prefix: &str) -> BTreeMap<&str, &StoredEntry> {
        let now_ms = self.now_ms();
        let mut visible = BTreeMap::new();

        for (key, entry) in self.entries.range::<str, _>((Included(prefix), Unbounded)) {
            if !key.starts_with(prefix) {
                break;
            }

            if !entry.is_expired(now_ms) {
                visible.insert(key.as_str(), entry);
            }
        }

        for transaction in &self.transactions {
            for (key, change) in transaction.range::<str, _>((Included(prefix), Unbounded)) {
                if !key.starts_with(prefix) {
                    break;
                }

                match change {
                    Some(entry) if !entry.is_expired(now_ms) => {
                        visible.insert(key.as_str(), entry);
                    }
                    _ => {
                        visible.remove(key.as_str());
                    }
                }
            }
        }

        visible
    }

    fn apply(&mut self, key: String, entry: Option<StoredEntry>) {
        if let Some(transaction) = self.transactions.last_mut() {
            transaction.insert(key, entry);
        } else if let Some(entry) = entry {
            self.entries.insert(key, entry);
        } else {
            self.entries.remove(&key);
        }
    }
}

fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }

    Ok(())
}

fn require_version(key: &str, expected: u64, actual: Option<u64>) -> Result<(), StoreError> {
    if actual != Some(expected) {
        return Err(StoreError::VersionMismatch {
            key: key.to_owned(),
            expected,
            actual,
        });
    }

    Ok(())
}
