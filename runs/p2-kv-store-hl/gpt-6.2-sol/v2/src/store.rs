use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Error};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

impl Entry {
    fn is_live(&self, now: u64) -> bool {
        self.expires_at_ms
            .map_or(true, |expires_at| now < expires_at)
    }
}

#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WriteMetadata {
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

/// An ordered in-memory store with transaction-local changes.
#[derive(Debug, Default)]
pub struct KvStore {
    clock: Clock,
    entries: BTreeMap<String, Entry>,
    // A None change shadows any entry with the same key in an enclosing scope.
    transactions: Vec<BTreeMap<String, Option<Entry>>>,
}

impl KvStore {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn with_time(timestamp_ms: u64) -> Self {
        Self {
            clock: Clock::manual(timestamp_ms),
            ..Self::default()
        }
    }

    pub fn clock(&self) -> &Clock {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, Error> {
        validate_key(key)?;

        Ok(self.find(key, self.clock.now()).cloned())
    }

    pub fn put(&mut self, key: &str, value: impl Into<Vec<u8>>) -> Result<WriteMetadata, Error> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, Error> {
        validate_key(key)?;

        let now = self.clock.now();
        let actual = self.find(key, now).map(|entry| entry.version);

        if options.only_if_absent && actual.is_some() {
            return Err(Error::KeyAlreadyExists { key: key.into() });
        }
        if options.only_if_present && actual.is_none() {
            return Err(Error::KeyNotFound { key: key.into() });
        }
        if let Some(expected) = options.expected_version {
            check_version(key, expected, actual)?;
        }

        let metadata = WriteMetadata {
            version: actual.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        let entry = Entry {
            key: key.into(),
            value: value.into(),
            version: metadata.version,
            expires_at_ms: metadata.expires_at_ms,
        };

        self.apply(key.into(), Some(entry));
        Ok(metadata)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, Error> {
        validate_key(key)?;

        let existed = self.find(key, self.clock.now()).is_some();
        if existed {
            self.apply(key.into(), None);
        }

        Ok(existed)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, Error> {
        validate_key(key)?;

        let actual = self.find(key, self.clock.now()).map(|entry| entry.version);
        check_version(key, expected, actual)?;

        self.apply(key.into(), None);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let limit = limit.unwrap_or(usize::MAX);
        if limit == 0 {
            return Vec::new();
        }

        let now = self.clock.now();
        if self.transactions.is_empty() {
            return self
                .entries
                .range::<str, _>((Included(prefix), Unbounded))
                .take_while(|(key, _)| key.starts_with(prefix))
                .filter(|(_, entry)| entry.is_live(now))
                .take(limit)
                .map(|(_, entry)| entry.clone())
                .collect();
        }

        self.collect_live(prefix, now)
            .into_values()
            .take(limit)
            .cloned()
            .collect()
    }

    pub fn len(&self) -> usize {
        let now = self.clock.now();

        if self.transactions.is_empty() {
            self.entries
                .values()
                .filter(|entry| entry.is_live(now))
                .count()
        } else {
            self.collect_live("", now).len()
        }
    }

    pub fn is_empty(&self) -> bool {
        let now = self.clock.now();

        if self.transactions.is_empty() {
            !self.entries.values().any(|entry| entry.is_live(now))
        } else {
            self.collect_live("", now).is_empty()
        }
    }

    pub fn cleanup_expired(&mut self) -> usize {
        let now = self.clock.now();

        if let Some(changes) = self.transactions.last_mut() {
            let mut removed = 0;
            for change in changes.values_mut() {
                if let Some(entry) = change {
                    if !entry.is_live(now) {
                        *change = None;
                        removed += 1;
                    }
                }
            }

            removed
        } else {
            let before = self.entries.len();
            self.entries.retain(|_, entry| entry.is_live(now));

            before - self.entries.len()
        }
    }

    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    pub fn commit(&mut self) -> Result<(), Error> {
        let changes = self.transactions.pop().ok_or(Error::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            parent.extend(changes);
        } else {
            for (key, change) in changes {
                self.apply(key, change);
            }
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), Error> {
        self.transactions.pop().ok_or(Error::NoActiveTransaction)?;

        Ok(())
    }

    fn find(&self, key: &str, now: u64) -> Option<&Entry> {
        for changes in self.transactions.iter().rev() {
            if let Some(change) = changes.get(key) {
                return change.as_ref().filter(|entry| entry.is_live(now));
            }
        }

        self.entries.get(key).filter(|entry| entry.is_live(now))
    }

    fn apply(&mut self, key: String, change: Option<Entry>) {
        if let Some(changes) = self.transactions.last_mut() {
            changes.insert(key, change);
        } else if let Some(entry) = change {
            self.entries.insert(key, entry);
        } else {
            self.entries.remove(&key);
        }
    }

    fn collect_live(&self, prefix: &str, now: u64) -> BTreeMap<&str, &Entry> {
        let mut visible = self
            .entries
            .range::<str, _>((Included(prefix), Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, entry)| entry.is_live(now))
            .map(|(key, entry)| (key.as_str(), entry))
            .collect::<BTreeMap<_, _>>();

        for changes in &self.transactions {
            for (key, change) in changes.range::<str, _>((Included(prefix), Unbounded)) {
                if !key.starts_with(prefix) {
                    break;
                }

                match change {
                    Some(entry) if entry.is_live(now) => {
                        visible.insert(key, entry);
                    }
                    _ => {
                        visible.remove(key.as_str());
                    }
                }
            }
        }

        visible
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
            key: key.into(),
            expected,
            actual,
        });
    }

    Ok(())
}
