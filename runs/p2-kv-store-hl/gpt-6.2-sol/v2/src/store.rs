use crate::clock::Clock;
use crate::scopes::{Record, Scopes};
use crate::StoreError;

/// A snapshot of a live key and its value.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at: Option<u64>,
}

impl Entry {
    fn snapshot(key: &str, record: &Record) -> Self {
        Self {
            key: key.to_owned(),
            value: record.value.clone(),
            version: record.metadata.version,
            expires_at: record.metadata.expires_at,
        }
    }
}

/// Optional expiration and preconditions for a write.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

/// The assigned version and absolute expiration time in epoch milliseconds.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WriteMetadata {
    pub version: u64,
    pub expires_at: Option<u64>,
}

/// A key-value store whose operations use the view of the innermost transaction.
pub struct KvStore {
    clock: Clock,
    scopes: Scopes,
}

impl Default for KvStore {
    fn default() -> Self {
        Self::new()
    }
}

impl KvStore {
    /// Creates an empty store using the system clock.
    pub fn new() -> Self {
        Self {
            clock: Clock::System,
            scopes: Scopes::default(),
        }
    }

    /// Creates an empty store with a manually controlled clock.
    pub fn with_time(milliseconds: u64) -> Self {
        Self {
            clock: Clock::manual(milliseconds),
            scopes: Scopes::default(),
        }
    }

    /// Returns the current timestamp in milliseconds.
    pub fn now(&self) -> u64 {
        self.clock.now()
    }

    /// Advances a manual clock, saturating at `u64::MAX`. Has no effect on system time.
    pub fn advance_time(&self, milliseconds: u64) {
        self.clock.advance(milliseconds);
    }

    /// Sets a manual clock to a timestamp. Has no effect on system time.
    pub fn set_time(&self, milliseconds: u64) {
        self.clock.set(milliseconds);
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;
        Ok(self
            .live(key, self.now())
            .map(|record| Entry::snapshot(key, record)))
    }

    /// Writes a value with no expiration or preconditions.
    pub fn put(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
    ) -> Result<WriteMetadata, StoreError> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, StoreError> {
        validate_key(key)?;

        let now = self.now();
        let actual = self.live(key, now).map(|record| record.metadata.version);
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
            check_version(key, expected, actual)?;
        }

        let metadata = WriteMetadata {
            version: actual.map_or(1, |version| version + 1),
            expires_at: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        self.scopes.change(
            key,
            Some(Record {
                value: value.into(),
                metadata,
            }),
        );
        Ok(metadata)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        self.remove(key, None)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, StoreError> {
        self.remove(key, Some(expected))
    }

    fn remove(&mut self, key: &str, expected: Option<u64>) -> Result<bool, StoreError> {
        validate_key(key)?;

        let actual = self
            .live(key, self.now())
            .map(|record| record.metadata.version);
        if let Some(expected) = expected {
            check_version(key, expected, actual)?;
        }
        if actual.is_none() {
            return Ok(false);
        }

        self.scopes.change(key, None);
        Ok(true)
    }

    /// Returns matching live entries in key order, up to the given limit.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        self.live_entries(prefix)
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| Entry::snapshot(key, record))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.live_entries("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.live_entries("").next().is_none()
    }

    /// Removes expired records written in the current scope.
    pub fn cleanup_expired(&mut self) -> usize {
        self.scopes.cleanup(self.now())
    }

    pub fn transaction_depth(&self) -> usize {
        self.scopes.depth()
    }

    pub fn begin(&mut self) {
        self.scopes.begin();
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        self.scopes.commit()
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        self.scopes.rollback()
    }

    fn live(&self, key: &str, now: u64) -> Option<&Record> {
        self.scopes.get(key).filter(|record| record.is_live(now))
    }

    fn live_entries<'a>(&'a self, prefix: &'a str) -> impl Iterator<Item = (&'a str, &'a Record)> {
        let now = self.now();
        self.scopes
            .visible(prefix)
            .filter(move |(_, record)| record.is_live(now))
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
