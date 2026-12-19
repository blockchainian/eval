use crate::clock::{Clock, SystemClock};
use crate::entry::{Entry, EntryMeta, WriteOptions};
use crate::error::KvError;
use crate::layers::Layers;

/// In-memory key-value store with TTL, per-key versions and nested transactions.
///
/// All reads see the current view: the innermost active transaction layered over
/// its enclosing transactions and the committed store, with expired entries hidden.
#[derive(Debug, Default)]
pub struct KvStore<C: Clock = SystemClock> {
    layers: Layers,
    clock: C,
}

impl KvStore<SystemClock> {
    /// Creates an empty store driven by the system clock.
    pub fn new() -> Self {
        Self::with_clock(SystemClock)
    }
}

impl<C: Clock> KvStore<C> {
    /// Creates an empty store driven by `clock`.
    pub fn with_clock(clock: C) -> Self {
        Self {
            layers: Layers::default(),
            clock,
        }
    }

    /// Returns the clock driving expiration.
    pub fn clock(&self) -> &C {
        &self.clock
    }

    /// Returns the current timestamp in milliseconds.
    pub fn now(&self) -> u64 {
        self.clock.now_ms()
    }

    /// Returns the live entry for `key`, or `None` when it is absent or expired.
    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        validate_key(key)?;

        Ok(self.find_live(key).cloned())
    }

    /// Writes `value` unconditionally without TTL.
    pub fn set(&mut self, key: &str, value: impl Into<Vec<u8>>) -> Result<EntryMeta, KvError> {
        self.set_with(key, value, WriteOptions::default())
    }

    /// Writes `value` with the TTL and preconditions in `options`.
    ///
    /// A failed precondition leaves the store unchanged.
    pub fn set_with(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<EntryMeta, KvError> {
        validate_key(key)?;

        let now = self.now();
        let live_version = self.find_live(key).map(|entry| entry.version);
        check_preconditions(key, live_version, &options)?;

        let entry = Entry {
            key: key.to_owned(),
            value: value.into(),
            version: live_version.map_or(1, |version| version + 1),
            expires_at: options.ttl_ms.map(|ttl_ms| now.saturating_add(ttl_ms)),
        };
        let meta = entry.meta();
        self.layers.put(entry);

        Ok(meta)
    }

    /// Deletes the live entry for `key`. Returns `false` when it is absent or expired.
    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        validate_key(key)?;

        if self.find_live(key).is_none() {
            return Ok(false);
        }
        self.layers.remove(key);

        Ok(true)
    }

    /// Deletes the live entry for `key` only if its version is `expected`.
    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, KvError> {
        validate_key(key)?;

        let actual = self.find_live(key).map(|entry| entry.version);
        if actual != Some(expected) {
            return Err(KvError::VersionMismatch {
                key: key.to_owned(),
                expected,
                actual,
            });
        }
        self.layers.remove(key);

        Ok(true)
    }

    /// Returns live entries whose keys start with `prefix`, ordered by key and
    /// capped at `limit` entries when given. An empty prefix matches every key.
    pub fn scan(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now = self.now();

        self.layers
            .find_by_prefix(prefix)
            .into_iter()
            .filter(|entry| !entry.is_expired(now))
            .take(limit.unwrap_or(usize::MAX))
            .cloned()
            .collect()
    }

    /// Returns the number of live keys in the current view.
    pub fn len(&self) -> usize {
        let now = self.now();

        self.layers
            .find_by_prefix("")
            .into_iter()
            .filter(|entry| !entry.is_expired(now))
            .count()
    }

    /// Returns whether the current view has no live keys.
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Removes expired entries from the current scope and returns how many were removed.
    pub fn purge_expired(&mut self) -> usize {
        let now = self.now();

        self.layers.remove_where(|entry| entry.is_expired(now))
    }

    /// Starts a transaction nested inside any active one.
    pub fn begin(&mut self) {
        self.layers.begin();
    }

    /// Commits the innermost transaction into its parent scope.
    pub fn commit(&mut self) -> Result<(), KvError> {
        if self.layers.commit() {
            Ok(())
        } else {
            Err(KvError::NoActiveTransaction)
        }
    }

    /// Discards the innermost transaction.
    pub fn rollback(&mut self) -> Result<(), KvError> {
        if self.layers.rollback() {
            Ok(())
        } else {
            Err(KvError::NoActiveTransaction)
        }
    }

    /// Returns the number of active nested transactions.
    pub fn depth(&self) -> usize {
        self.layers.depth()
    }

    fn find_live(&self, key: &str) -> Option<&Entry> {
        let now = self.now();

        self.layers.find(key).filter(|entry| !entry.is_expired(now))
    }
}

fn validate_key(key: &str) -> Result<(), KvError> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }

    Ok(())
}

fn check_preconditions(
    key: &str,
    live_version: Option<u64>,
    options: &WriteOptions,
) -> Result<(), KvError> {
    if options.only_if_absent && live_version.is_some() {
        return Err(KvError::KeyAlreadyExists {
            key: key.to_owned(),
        });
    }

    if options.only_if_present && live_version.is_none() {
        return Err(KvError::KeyNotFound {
            key: key.to_owned(),
        });
    }

    if let Some(expected) = options.expected_version {
        if live_version != Some(expected) {
            return Err(KvError::VersionMismatch {
                key: key.to_owned(),
                expected,
                actual: live_version,
            });
        }
    }

    Ok(())
}
