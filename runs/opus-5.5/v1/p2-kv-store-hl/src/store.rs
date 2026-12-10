//! The transactional key-value store.

use std::collections::BTreeMap;
use std::ops::Bound;

use crate::clock::{Clock, SystemClock};
use crate::entry::{Entry, EntryMeta, WriteOptions};
use crate::error::KvError;

/// A stored value with its metadata; the key lives in the enclosing map.
#[derive(Debug, Clone)]
struct Record {
    value: Vec<u8>,
    version: u64,
    expires_at: Option<u64>,
}

impl Record {
    fn is_live(&self, now: u64) -> bool {
        match self.expires_at {
            Some(expires_at) => now < expires_at,
            None => true,
        }
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_string(),
            value: self.value.clone(),
            version: self.version,
            expires_at: self.expires_at,
        }
    }
}

/// Uncommitted changes of one transaction: `Some` is a write, `None` a delete.
type Layer = BTreeMap<String, Option<Record>>;

/// An in-memory key-value store with TTLs, per-key versions and nested
/// transactions.
///
/// Expired entries behave exactly like absent keys. Writes inside a
/// transaction go to the innermost transaction and reach the store only when
/// the outermost transaction commits.
#[derive(Debug)]
pub struct Store<C = SystemClock> {
    clock: C,
    committed: BTreeMap<String, Record>,
    transactions: Vec<Layer>,
}

impl Store<SystemClock> {
    /// Creates an empty store driven by the system clock.
    pub fn new() -> Self {
        Self::with_clock(SystemClock)
    }
}

impl Default for Store<SystemClock> {
    fn default() -> Self {
        Self::new()
    }
}

impl<C: Clock> Store<C> {
    /// Creates an empty store driven by `clock`.
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            committed: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    /// Returns the store's clock, which can be read or controlled through
    /// this shared reference.
    pub fn clock(&self) -> &C {
        &self.clock
    }

    /// Returns the live entry for `key`, or `None` if it is absent or expired.
    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        validate_key(key)?;

        let now = self.clock.now_ms();
        Ok(self.find_live(key, now).map(|record| record.to_entry(key)))
    }

    /// Writes `value` unconditionally with no TTL.
    pub fn set(&mut self, key: &str, value: impl Into<Vec<u8>>) -> Result<EntryMeta, KvError> {
        self.set_with(key, value, WriteOptions::default())
    }

    /// Writes `value` with an optional TTL and optional preconditions.
    ///
    /// Preconditions are checked against the live entry in this order:
    /// only-if-absent, only-if-present, expected version. A failed write
    /// leaves the store unchanged.
    pub fn set_with(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<EntryMeta, KvError> {
        validate_key(key)?;

        let now = self.clock.now_ms();
        let live_version = self.find_live(key, now).map(|record| record.version);
        check_preconditions(key, live_version, &options)?;

        let record = Record {
            value: value.into(),
            version: live_version.map_or(1, |version| version.saturating_add(1)),
            expires_at: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        let meta = EntryMeta {
            version: record.version,
            expires_at: record.expires_at,
        };
        self.apply(key.to_string(), Some(record));
        Ok(meta)
    }

    /// Removes `key`; returns whether a live entry existed.
    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        validate_key(key)?;

        let now = self.clock.now_ms();
        if self.find_live(key, now).is_none() {
            return Ok(false);
        }

        self.apply(key.to_string(), None);
        Ok(true)
    }

    /// Removes `key` only if its live version equals `expected`.
    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, KvError> {
        validate_key(key)?;

        let now = self.clock.now_ms();
        let actual = self.find_live(key, now).map(|record| record.version);
        if actual != Some(expected) {
            return Err(KvError::VersionMismatch {
                key: key.to_string(),
                expected,
                actual,
            });
        }

        self.apply(key.to_string(), None);
        Ok(true)
    }

    /// Returns live entries whose keys start with `prefix`, ordered by key,
    /// at most `limit` of them when a limit is given.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now = self.clock.now_ms();
        self.visible(prefix, now)
            .into_iter()
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| record.to_entry(key))
            .collect()
    }

    /// Returns the number of live keys in the current view.
    pub fn len(&self) -> usize {
        let now = self.clock.now_ms();
        self.visible("", now).len()
    }

    /// Returns whether the current view has no live keys.
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Removes expired entries from the current scope and returns how many
    /// were removed.
    ///
    /// Outside a transaction this cleans the store itself. Inside one it
    /// cleans only the innermost transaction, leaving a delete marker where
    /// an outer scope holds the same key so that the outer entry stays hidden.
    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();

        let Some((innermost, outer)) = self.transactions.split_last_mut() else {
            let before = self.committed.len();
            self.committed.retain(|_, record| record.is_live(now));
            return before - self.committed.len();
        };

        let expired: Vec<String> = innermost
            .iter()
            .filter(|(_, slot)| matches!(slot, Some(record) if !record.is_live(now)))
            .map(|(key, _)| key.clone())
            .collect();

        for key in &expired {
            let shadows_outer = self.committed.contains_key(key)
                || outer.iter().any(|layer| layer.contains_key(key));
            if shadows_outer {
                innermost.insert(key.clone(), None);
            } else {
                innermost.remove(key);
            }
        }
        expired.len()
    }

    /// Starts a transaction nested inside any active one.
    pub fn begin(&mut self) {
        self.transactions.push(Layer::new());
    }

    /// Returns the transaction nesting depth; 0 when none is active.
    pub fn depth(&self) -> usize {
        self.transactions.len()
    }

    /// Commits the innermost transaction into its parent, or into the store
    /// when it is the outermost one.
    pub fn commit(&mut self) -> Result<(), KvError> {
        let changes = self
            .transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        for (key, slot) in changes {
            self.apply(key, slot);
        }
        Ok(())
    }

    /// Discards the innermost transaction's changes.
    pub fn rollback(&mut self) -> Result<(), KvError> {
        self.transactions
            .pop()
            .map(|_| ())
            .ok_or(KvError::NoActiveTransaction)
    }

    /// Returns the live record for `key` in the current view.
    fn find_live(&self, key: &str, now: u64) -> Option<&Record> {
        let slot = self
            .transactions
            .iter()
            .rev()
            .find_map(|layer| layer.get(key))
            .map(Option::as_ref)
            .unwrap_or_else(|| self.committed.get(key));
        slot.filter(|record| record.is_live(now))
    }

    /// Returns the live records under `prefix` in the current view, ordered
    /// by key, with inner transactions overriding outer scopes.
    fn visible(&self, prefix: &str, now: u64) -> Vec<(&str, &Record)> {
        let mut view: BTreeMap<&str, Option<&Record>> = self
            .committed
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .map(|(key, record)| (key.as_str(), Some(record)))
            .collect();

        for layer in &self.transactions {
            let changes = layer
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
                .take_while(|(key, _)| key.starts_with(prefix));
            for (key, slot) in changes {
                view.insert(key.as_str(), slot.as_ref());
            }
        }

        view.into_iter()
            .filter_map(|(key, slot)| {
                slot.filter(|record| record.is_live(now))
                    .map(|record| (key, record))
            })
            .collect()
    }

    /// Records a write (`Some`) or delete (`None`) in the innermost
    /// transaction, or directly in the store when none is active.
    fn apply(&mut self, key: String, slot: Option<Record>) {
        if let Some(innermost) = self.transactions.last_mut() {
            innermost.insert(key, slot);
            return;
        }

        match slot {
            Some(record) => {
                self.committed.insert(key, record);
            }
            None => {
                self.committed.remove(&key);
            }
        }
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
    if options.if_absent && live_version.is_some() {
        return Err(KvError::KeyAlreadyExists {
            key: key.to_string(),
        });
    }

    if options.if_present && live_version.is_none() {
        return Err(KvError::KeyNotFound {
            key: key.to_string(),
        });
    }

    if let Some(expected) = options.expected_version {
        if live_version != Some(expected) {
            return Err(KvError::VersionMismatch {
                key: key.to_string(),
                expected,
                actual: live_version,
            });
        }
    }

    Ok(())
}
