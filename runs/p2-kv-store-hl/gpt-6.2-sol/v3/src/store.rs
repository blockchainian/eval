use crate::clock::Clock;
use crate::view::View;
use crate::{Entry, Error, ManualClock, WriteMetadata, WriteOptions};

/// An in-memory byte store with a stack of nested transactions.
#[derive(Debug, Default)]
pub struct KvStore {
    clock: Clock,
    view: View,
}

impl KvStore {
    /// Create an empty store using system time.
    pub fn new() -> Self {
        Self::default()
    }

    /// Create an empty store using the supplied clock.
    pub fn with_clock(clock: ManualClock) -> Self {
        Self {
            clock: Clock::Manual(clock),
            view: View::default(),
        }
    }

    pub fn now_ms(&self) -> u64 {
        self.clock.now_ms()
    }

    pub fn get(&self, key: &str) -> Result<Option<&Entry>, Error> {
        validate_key(key)?;
        Ok(self.view.get(key, self.now_ms()))
    }

    pub fn set(&mut self, key: &str, value: impl Into<Vec<u8>>) -> Result<WriteMetadata, Error> {
        self.set_with_options(key, value, WriteOptions::default())
    }

    pub fn set_with_options(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, Error> {
        validate_key(key)?;

        let now_ms = self.now_ms();
        let actual = self.view.get(key, now_ms).map(|entry| entry.version);
        if options.only_if_absent && actual.is_some() {
            return Err(Error::KeyAlreadyExists {
                key: key.to_owned(),
            });
        }
        if options.only_if_present && actual.is_none() {
            return Err(Error::KeyNotFound {
                key: key.to_owned(),
            });
        }
        if let Some(expected) = options.expected_version {
            check_version(key, expected, actual)?;
        }

        let version = actual.map_or(1, |version| version.saturating_add(1));
        let expires_at_ms = options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms));
        self.view.put(Entry {
            key: key.to_owned(),
            value: value.into(),
            version,
            expires_at_ms,
        });

        Ok(WriteMetadata {
            version,
            expires_at_ms,
        })
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, Error> {
        validate_key(key)?;
        if self.view.get(key, self.now_ms()).is_none() {
            return Ok(false);
        }

        self.view.delete(key);
        Ok(true)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, Error> {
        validate_key(key)?;

        let actual = self.view.get(key, self.now_ms()).map(|entry| entry.version);
        check_version(key, expected, actual)?;
        self.view.delete(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<&Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        self.view
            .scan(prefix, self.now_ms())
            .take(limit.unwrap_or(usize::MAX))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.view.scan("", self.now_ms()).count()
    }

    pub fn is_empty(&self) -> bool {
        self.view.scan("", self.now_ms()).next().is_none()
    }

    pub fn cleanup_expired(&mut self) -> usize {
        let now_ms = self.now_ms();
        self.view.cleanup(now_ms)
    }

    pub fn begin(&mut self) {
        self.view.begin();
    }

    pub fn transaction_depth(&self) -> usize {
        self.view.depth()
    }

    pub fn commit(&mut self) -> Result<(), Error> {
        self.view.commit()
    }

    pub fn rollback(&mut self) -> Result<(), Error> {
        self.view.rollback()
    }
}

fn validate_key(key: &str) -> Result<(), Error> {
    if key.is_empty() {
        return Err(Error::EmptyKey);
    }

    Ok(())
}

fn check_version(key: &str, expected: u64, actual: Option<u64>) -> Result<(), Error> {
    if actual != Some(expected) {
        return Err(Error::VersionMismatch {
            key: key.to_owned(),
            expected,
            actual,
        });
    }

    Ok(())
}
