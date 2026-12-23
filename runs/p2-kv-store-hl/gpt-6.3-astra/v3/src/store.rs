use crate::write::check_version;
use crate::{Clock, Error, Metadata, SystemClock, WriteOptions};
use std::collections::{BTreeMap, BTreeSet};
use std::ops::Bound::{Included, Unbounded};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

impl Entry {
    fn expired(&self, now: u64) -> bool {
        self.expires_at_ms.is_some_and(|deadline| deadline <= now)
    }
}

// Each scope owns the original state of every key it has changed.
type UndoLog = BTreeMap<String, Option<Entry>>;

#[derive(Debug, Default)]
pub struct Store<C = SystemClock> {
    clock: C,
    entries: BTreeMap<String, Entry>,
    expirations: BTreeMap<u64, BTreeSet<String>>,
    transactions: Vec<UndoLog>,
}

impl Store<SystemClock> {
    pub fn new() -> Self {
        Self::default()
    }
}

fn validate_key(key: &str) -> Result<(), Error> {
    if key.is_empty() {
        return Err(Error::EmptyKey);
    }
    Ok(())
}

impl<C: Clock> Store<C> {
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            entries: BTreeMap::new(),
            expirations: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    fn live_entry(&self, key: &str, now: u64) -> Option<&Entry> {
        self.entries.get(key).filter(|entry| !entry.expired(now))
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, Error> {
        validate_key(key)?;
        Ok(self.live_entry(key, self.clock.now_ms()).cloned())
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now = self.clock.now_ms();
        self.entries
            .range::<str, _>((Included(prefix), Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, entry)| !entry.expired(now))
            .take(limit.unwrap_or(usize::MAX))
            .map(|(_, entry)| entry.clone())
            .collect()
    }

    pub fn len(&self) -> usize {
        let now = self.clock.now_ms();
        let expired: usize = self
            .expirations
            .range(..=now)
            .map(|(_, keys)| keys.len())
            .sum();
        self.entries.len() - expired
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn put(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<Metadata, Error> {
        validate_key(key)?;
        let now = self.clock.now_ms();
        let current = self.live_entry(key, now).map(|entry| entry.version);
        let metadata = options.prepare(key, current, now)?;

        let entry = Entry {
            key: key.to_owned(),
            value: value.into(),
            version: metadata.version,
            expires_at_ms: metadata.expires_at_ms,
        };
        self.change(key, Some(entry));
        Ok(metadata)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, Error> {
        validate_key(key)?;
        if self.live_entry(key, self.clock.now_ms()).is_none() {
            return Ok(false);
        }
        self.change(key, None);
        Ok(true)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, Error> {
        validate_key(key)?;
        let current = self
            .live_entry(key, self.clock.now_ms())
            .map(|entry| entry.version);
        check_version(key, expected, current)?;
        self.change(key, None);
        Ok(true)
    }

    fn change(&mut self, key: &str, replacement: Option<Entry>) {
        let previous = self.replace(key, replacement);
        if let Some(scope) = self.transactions.last_mut() {
            scope.entry(key.to_owned()).or_insert(previous);
        }
    }

    // Rollback also updates the deadline index, but must not log another change.
    fn replace(&mut self, key: &str, replacement: Option<Entry>) -> Option<Entry> {
        let previous = self.entries.remove(key);
        if let Some(deadline) = previous.as_ref().and_then(|entry| entry.expires_at_ms) {
            let keys = self
                .expirations
                .get_mut(&deadline)
                .expect("missing deadline");
            keys.remove(key);
            if keys.is_empty() {
                self.expirations.remove(&deadline);
            }
        }

        if let Some(entry) = replacement {
            if let Some(deadline) = entry.expires_at_ms {
                self.expirations
                    .entry(deadline)
                    .or_default()
                    .insert(key.to_owned());
            }
            self.entries.insert(key.to_owned(), entry);
        }
        previous
    }

    /// Purge only entries written in the current scope, leaving rollback intact.
    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        let expired: Vec<String> = match self.transactions.last() {
            Some(scope) => scope
                .keys()
                .filter(|key| {
                    self.entries
                        .get(*key)
                        .is_some_and(|entry| entry.expired(now))
                })
                .cloned()
                .collect(),
            None => self
                .expirations
                .range(..=now)
                .flat_map(|(_, keys)| keys.iter().cloned())
                .collect(),
        };
        for key in &expired {
            self.replace(key, None);
        }
        expired.len()
    }

    pub fn depth(&self) -> usize {
        self.transactions.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(UndoLog::new());
    }

    pub fn commit(&mut self) -> Result<(), Error> {
        let changes = self.transactions.pop().ok_or(Error::NoActiveTransaction)?;
        if let Some(parent) = self.transactions.last_mut() {
            for (key, original) in changes {
                parent.entry(key).or_insert(original);
            }
        }
        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), Error> {
        let changes = self.transactions.pop().ok_or(Error::NoActiveTransaction)?;
        for (key, original) in changes {
            self.replace(&key, original);
        }
        Ok(())
    }
}
