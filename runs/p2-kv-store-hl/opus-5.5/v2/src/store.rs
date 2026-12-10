use std::collections::BTreeMap;
use std::ops::Bound;

use crate::clock::{Clock, SystemClock};
use crate::entry::{Entry, EntryMeta};
use crate::error::{KvError, KvResult};
use crate::options::WriteOptions;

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
            key: key.to_owned(),
            value: self.value.clone(),
            version: self.version,
            expires_at: self.expires_at,
        }
    }
}

/// A transaction's pending changes: `Some` is a write, `None` a delete.
type Layer = BTreeMap<String, Option<Record>>;

/// An in-memory key-value store with TTL, per-key versions and nested
/// transactions.
///
/// Committed data lives in `base`. Each open transaction pushes a layer whose
/// writes and deletes shadow everything beneath it; reads resolve a key from
/// the innermost layer outwards.
#[derive(Debug)]
pub struct KvStore<C: Clock = SystemClock> {
    clock: C,
    base: BTreeMap<String, Record>,
    layers: Vec<Layer>,
}

impl KvStore<SystemClock> {
    /// Creates an empty store driven by the system clock.
    pub fn new() -> Self {
        Self::with_clock(SystemClock)
    }
}

impl Default for KvStore<SystemClock> {
    fn default() -> Self {
        Self::new()
    }
}

impl<C: Clock> KvStore<C> {
    /// Creates an empty store driven by `clock`.
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            base: BTreeMap::new(),
            layers: Vec::new(),
        }
    }

    /// Returns the store's clock.
    pub fn clock(&self) -> &C {
        &self.clock
    }

    /// Returns the live entry for `key`, or `None` if it is absent or expired.
    pub fn get(&self, key: &str) -> KvResult<Option<Entry>> {
        check_key(key)?;

        let now = self.clock.now_ms();
        Ok(self.find_live(key, now).map(|record| record.to_entry(key)))
    }

    /// Writes `value` unconditionally with no TTL.
    pub fn set(&mut self, key: &str, value: impl Into<Vec<u8>>) -> KvResult<EntryMeta> {
        self.set_with(key, value, WriteOptions::default())
    }

    /// Writes `value` with the TTL and preconditions in `options`.
    ///
    /// Preconditions are checked against the live state in this order:
    /// empty key, only-if-absent, only-if-present, expected version. A failed
    /// write leaves the store unchanged.
    pub fn set_with(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> KvResult<EntryMeta> {
        check_key(key)?;

        let now = self.clock.now_ms();
        let current = self.find_live(key, now).map(|record| record.version);
        if options.only_if_absent && current.is_some() {
            return Err(KvError::KeyAlreadyExists {
                key: key.to_owned(),
            });
        }
        if options.only_if_present && current.is_none() {
            return Err(KvError::KeyNotFound {
                key: key.to_owned(),
            });
        }
        if let Some(expected) = options.expected_version {
            check_version(key, expected, current)?;
        }

        let meta = EntryMeta {
            version: current.map_or(1, |version| version + 1),
            expires_at: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        let record = Record {
            value: value.into(),
            version: meta.version,
            expires_at: meta.expires_at,
        };
        self.put(key, Some(record));
        Ok(meta)
    }

    /// Deletes `key`; returns whether a live entry was removed.
    pub fn delete(&mut self, key: &str) -> KvResult<bool> {
        check_key(key)?;

        let now = self.clock.now_ms();
        if self.find_live(key, now).is_none() {
            return Ok(false);
        }

        self.put(key, None);
        Ok(true)
    }

    /// Deletes `key` only if its live version equals `expected`.
    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> KvResult<bool> {
        check_key(key)?;

        let now = self.clock.now_ms();
        let current = self.find_live(key, now).map(|record| record.version);
        check_version(key, expected, current)?;

        self.put(key, None);
        Ok(true)
    }

    /// Returns live entries whose keys start with `prefix`, ordered by key,
    /// at most `limit` of them when a limit is given.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now = self.clock.now_ms();
        self.view(prefix)
            .into_iter()
            .filter(|(_, record)| record.is_live(now))
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| record.to_entry(key))
            .collect()
    }

    /// Returns the number of live keys in the current view.
    pub fn len(&self) -> usize {
        let now = self.clock.now_ms();
        self.view("")
            .values()
            .filter(|record| record.is_live(now))
            .count()
    }

    /// Returns whether the current view has no live keys.
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Removes expired entries from the current scope and returns how many
    /// were removed.
    ///
    /// Outside a transaction this cleans the store itself. Inside one it
    /// cleans only the innermost transaction, turning each expired write into
    /// a delete so outer entries it shadowed stay hidden.
    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();

        match self.layers.last_mut() {
            Some(layer) => {
                let mut removed = 0;
                for slot in layer.values_mut() {
                    if slot.as_ref().is_some_and(|record| !record.is_live(now)) {
                        *slot = None;
                        removed += 1;
                    }
                }
                removed
            }
            None => {
                let before = self.base.len();
                self.base.retain(|_, record| record.is_live(now));
                before - self.base.len()
            }
        }
    }

    /// Opens a transaction nested inside any active one.
    pub fn begin(&mut self) {
        self.layers.push(Layer::new());
    }

    /// Commits the innermost transaction into its parent, or into the store
    /// when it is the outermost.
    pub fn commit(&mut self) -> KvResult<()> {
        let layer = self.layers.pop().ok_or(KvError::NoActiveTransaction)?;

        match self.layers.last_mut() {
            Some(parent) => parent.extend(layer),
            None => {
                for (key, slot) in layer {
                    match slot {
                        Some(record) => {
                            self.base.insert(key, record);
                        }
                        None => {
                            self.base.remove(&key);
                        }
                    }
                }
            }
        }
        Ok(())
    }

    /// Discards the innermost transaction's changes.
    pub fn rollback(&mut self) -> KvResult<()> {
        self.layers.pop().ok_or(KvError::NoActiveTransaction)?;
        Ok(())
    }

    /// Returns the number of active transactions; 0 when none.
    pub fn depth(&self) -> usize {
        self.layers.len()
    }

    fn find_live(&self, key: &str, now: u64) -> Option<&Record> {
        let record = match self.layers.iter().rev().find_map(|layer| layer.get(key)) {
            Some(slot) => slot.as_ref(),
            None => self.base.get(key),
        };
        record.filter(|record| record.is_live(now))
    }

    fn put(&mut self, key: &str, slot: Option<Record>) {
        match (self.layers.last_mut(), slot) {
            (Some(layer), slot) => {
                layer.insert(key.to_owned(), slot);
            }
            (None, Some(record)) => {
                self.base.insert(key.to_owned(), record);
            }
            (None, None) => {
                self.base.remove(key);
            }
        }
    }

    /// Merges the store and every layer into the visible records under
    /// `prefix`, expired ones included, ordered by key.
    fn view<'a>(&'a self, prefix: &'a str) -> BTreeMap<&'a str, &'a Record> {
        let mut merged: BTreeMap<&str, Option<&Record>> = with_prefix(&self.base, prefix)
            .map(|(key, record)| (key.as_str(), Some(record)))
            .collect();
        for layer in &self.layers {
            for (key, slot) in with_prefix(layer, prefix) {
                merged.insert(key.as_str(), slot.as_ref());
            }
        }

        merged
            .into_iter()
            .filter_map(|(key, record)| record.map(|record| (key, record)))
            .collect()
    }
}

fn check_key(key: &str) -> KvResult<()> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }
    Ok(())
}

fn check_version(key: &str, expected: u64, actual: Option<u64>) -> KvResult<()> {
    if actual != Some(expected) {
        return Err(KvError::VersionMismatch {
            key: key.to_owned(),
            expected,
            actual,
        });
    }
    Ok(())
}

fn with_prefix<'a, V>(
    map: &'a BTreeMap<String, V>,
    prefix: &'a str,
) -> impl Iterator<Item = (&'a String, &'a V)> {
    map.range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
        .take_while(move |(key, _)| key.starts_with(prefix))
}
