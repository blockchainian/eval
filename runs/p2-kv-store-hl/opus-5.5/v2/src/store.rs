use std::collections::BTreeMap;
use std::ops::Bound;

use crate::clock::{Clock, SystemClock};
use crate::entry::{Entry, EntryMeta, WriteOptions};
use crate::error::KvError;

/// Uncommitted changes of one transaction; `None` is a delete that shadows outer scopes.
type Layer = BTreeMap<String, Option<Entry>>;

/// In-memory key-value store with TTL, versioning and nested transactions.
#[derive(Debug, Default)]
pub struct KvStore<C: Clock = SystemClock> {
    clock: C,
    base: BTreeMap<String, Entry>,
    transactions: Vec<Layer>,
}

impl KvStore<SystemClock> {
    pub fn new() -> Self {
        Self::with_clock(SystemClock)
    }
}

impl<C: Clock> KvStore<C> {
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            base: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn now(&self) -> u64 {
        self.clock.now_ms()
    }

    /// Returns the live entry for `key`, or `None` if it is absent or expired.
    pub fn get(&self, key: &str) -> Result<Option<&Entry>, KvError> {
        validate_key(key)?;

        Ok(self.find_live(key, self.now()))
    }

    /// Unconditionally writes `value` without TTL.
    pub fn put(&mut self, key: &str, value: impl Into<Vec<u8>>) -> Result<EntryMeta, KvError> {
        self.put_with(key, value, WriteOptions::default())
    }

    /// Writes `value` with an optional TTL once the preconditions in `options` hold.
    pub fn put_with(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<EntryMeta, KvError> {
        validate_key(key)?;
        let now = self.now();
        let live_version = self.find_live(key, now).map(|entry| entry.version);
        options.check(key, live_version)?;

        let entry = Entry {
            key: key.to_owned(),
            value: value.into(),
            version: live_version.map_or(1, |version| version.saturating_add(1)),
            expires_at: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        let meta = entry.meta();
        self.write(key.to_owned(), Some(entry));
        Ok(meta)
    }

    /// Removes a live key; returns whether one existed.
    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        validate_key(key)?;

        if self.find_live(key, self.now()).is_none() {
            return Ok(false);
        }

        self.write(key.to_owned(), None);
        Ok(true)
    }

    /// Removes `key` only if its live version equals `expected`.
    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, KvError> {
        validate_key(key)?;
        let actual = self.find_live(key, self.now()).map(|entry| entry.version);

        if actual != Some(expected) {
            return Err(KvError::VersionMismatch {
                key: key.to_owned(),
                expected,
                actual,
            });
        }

        self.write(key.to_owned(), None);
        Ok(true)
    }

    /// Returns live entries whose keys start with `prefix`, ordered by key, at most `limit` of them.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<&Entry> {
        let now = self.now();
        let mut view: BTreeMap<&str, Option<&Entry>> = with_prefix(&self.base, prefix)
            .map(|(key, entry)| (key.as_str(), Some(entry)))
            .collect();

        for layer in &self.transactions {
            view.extend(with_prefix(layer, prefix).map(|(key, slot)| (key.as_str(), slot.as_ref())));
        }

        view.into_values()
            .flatten()
            .filter(|entry| !entry.is_expired(now))
            .take(limit.unwrap_or(usize::MAX))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.scan_prefix("", None).len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Removes expired entries at the current scope and returns how many were removed.
    pub fn purge_expired(&mut self) -> usize {
        let now = self.now();

        let Some((top, outer)) = self.transactions.split_last_mut() else {
            let before = self.base.len();
            self.base.retain(|_, entry| !entry.is_expired(now));
            return before - self.base.len();
        };

        let expired: Vec<String> = top
            .iter()
            .filter(|(_, slot)| slot.as_ref().is_some_and(|entry| entry.is_expired(now)))
            .map(|(key, _)| key.clone())
            .collect();

        for key in &expired {
            if resolve(outer, &self.base, key).is_some() {
                top.insert(key.clone(), None);
            } else {
                top.remove(key);
            }
        }

        expired.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(Layer::new());
    }

    /// Merges the innermost transaction into its parent, or into the store at depth 1.
    pub fn commit(&mut self) -> Result<(), KvError> {
        let top = self.transactions.pop().ok_or(KvError::NoActiveTransaction)?;

        for (key, slot) in top {
            self.write(key, slot);
        }

        Ok(())
    }

    /// Discards the innermost transaction.
    pub fn rollback(&mut self) -> Result<(), KvError> {
        self.transactions
            .pop()
            .map(drop)
            .ok_or(KvError::NoActiveTransaction)
    }

    pub fn depth(&self) -> usize {
        self.transactions.len()
    }

    fn find_live(&self, key: &str, now: u64) -> Option<&Entry> {
        resolve(&self.transactions, &self.base, key).filter(|entry| !entry.is_expired(now))
    }

    /// Applies a write (`Some`) or delete (`None`) to the innermost scope.
    fn write(&mut self, key: String, slot: Option<Entry>) {
        match (self.transactions.last_mut(), slot) {
            (Some(top), slot) => {
                top.insert(key, slot);
            }
            (None, Some(entry)) => {
                self.base.insert(key, entry);
            }
            (None, None) => {
                self.base.remove(&key);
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

/// Finds the innermost entry for `key`, expired or not, across transaction layers and the base.
fn resolve<'a>(layers: &'a [Layer], base: &'a BTreeMap<String, Entry>, key: &str) -> Option<&'a Entry> {
    layers
        .iter()
        .rev()
        .find_map(|layer| layer.get(key))
        .map_or_else(|| base.get(key), Option::as_ref)
}

fn with_prefix<'a, 'p, V>(
    map: &'a BTreeMap<String, V>,
    prefix: &'p str,
) -> impl Iterator<Item = (&'a String, &'a V)> + use<'a, 'p, V> {
    map.range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
        .take_while(move |(key, _)| key.starts_with(prefix))
}
