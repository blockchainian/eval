use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Entry, EntryMeta, SetOptions, StoreError};

struct Record {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl Record {
    fn is_live(&self, now_ms: u64) -> bool {
        match self.meta.expires_at_ms {
            Some(expires_at) => now_ms < expires_at,
            None => true,
        }
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

enum Change {
    Write(Record),
    Delete,
}

pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, Record>,
    transactions: Vec<BTreeMap<String, Change>>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            base: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        validate_key(key)?;

        Ok(self
            .find_live(key, self.clock.now_ms())
            .map(|record| record.to_entry(key)))
    }

    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        validate_key(&key)?;

        let now_ms = self.clock.now_ms();
        let version = self
            .find_live(&key, now_ms)
            .map(|record| record.meta.version);
        if options.only_if_absent && version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && version.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected) = options.expected_version {
            check_version(&key, expected, version)?;
        }

        let meta = EntryMeta {
            version: version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl)),
        };
        self.apply(
            key,
            Change::Write(Record {
                value,
                meta: meta.clone(),
            }),
        );
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;
        if self.find_live(key, self.clock.now_ms()).is_none() {
            return Ok(false);
        }

        self.apply(key.to_owned(), Change::Delete);
        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;
        let version = self
            .find_live(key, self.clock.now_ms())
            .map(|record| record.meta.version);
        check_version(key, expected_version, version)?;

        self.apply(key.to_owned(), Change::Delete);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        self.list_live(prefix)
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| record.to_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.list_live("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();
        if let Some(layer) = self.transactions.last_mut() {
            let before = layer.len();
            layer.retain(|_, change| match change {
                Change::Write(record) => record.is_live(now_ms),
                Change::Delete => true,
            });
            return before - layer.len();
        }

        let before = self.base.len();
        self.base.retain(|_, record| record.is_live(now_ms));
        before - self.base.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let layer = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        if let Some(parent) = self.transactions.last_mut() {
            parent.extend(layer);
        } else {
            for (key, change) in layer {
                self.apply(key, change);
            }
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        self.transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        Ok(())
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }

    fn apply(&mut self, key: String, change: Change) {
        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key, change);
            return;
        }

        match change {
            Change::Write(record) => {
                self.base.insert(key, record);
            }
            Change::Delete => {
                self.base.remove(&key);
            }
        }
    }

    fn find_live(&self, key: &str, now_ms: u64) -> Option<&Record> {
        for layer in self.transactions.iter().rev() {
            if let Some(change) = layer.get(key) {
                // An expired write still shadows earlier layers until it is purged.
                return match change {
                    Change::Write(record) if record.is_live(now_ms) => Some(record),
                    _ => None,
                };
            }
        }

        self.base.get(key).filter(|record| record.is_live(now_ms))
    }

    fn list_live<'a>(&'a self, prefix: &str) -> impl Iterator<Item = (&'a str, &'a Record)> {
        let now_ms = self.clock.now_ms();
        let mut visible: BTreeMap<_, _> = self
            .base
            .range::<str, _>((Included(prefix), Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .map(|(key, record)| (key.as_str(), record))
            .collect();

        for layer in &self.transactions {
            let changes = layer
                .range::<str, _>((Included(prefix), Unbounded))
                .take_while(|(key, _)| key.starts_with(prefix));
            for (key, change) in changes {
                match change {
                    Change::Write(record) => {
                        visible.insert(key.as_str(), record);
                    }
                    Change::Delete => {
                        visible.remove(key.as_str());
                    }
                }
            }
        }

        visible
            .into_iter()
            .filter(move |(_, record)| record.is_live(now_ms))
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
