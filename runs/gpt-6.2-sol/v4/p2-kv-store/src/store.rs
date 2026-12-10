use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

use crate::{Clock, Entry, EntryMeta, SetOptions, StoreError};

pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, Entry>,
    transactions: Vec<BTreeMap<String, Option<Entry>>>,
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

        Ok(self.live_entry(key, self.clock.now_ms()).cloned())
    }

    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        validate_key(&key)?;

        let now = self.clock.now_ms();
        let version = self.live_entry(&key, now).map(|entry| entry.meta.version);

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
            version: version.map_or(1, |previous| previous + 1),
            expires_at_ms: options.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        };
        let entry = Entry {
            key: key.clone(),
            value,
            meta: meta.clone(),
        };

        if let Some(transaction) = self.transactions.last_mut() {
            transaction.insert(key, Some(entry));
        } else {
            self.base.insert(key, entry);
        }

        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;

        if self.live_entry(key, self.clock.now_ms()).is_none() {
            return Ok(false);
        }

        self.remove(key);
        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;

        let version = self
            .live_entry(key, self.clock.now_ms())
            .map(|entry| entry.meta.version);
        check_version(key, expected_version, version)?;

        self.remove(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        self.live_entries(prefix)
            .take(limit.unwrap_or(usize::MAX))
            .cloned()
            .collect()
    }

    pub fn len(&self) -> usize {
        self.live_entries("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();

        if let Some(transaction) = self.transactions.last_mut() {
            let previous_len = transaction.len();
            transaction.retain(|_, entry| entry.as_ref().map_or(true, |entry| is_live(entry, now)));
            previous_len - transaction.len()
        } else {
            let previous_len = self.base.len();
            self.base.retain(|_, entry| is_live(entry, now));
            previous_len - self.base.len()
        }
    }

    pub fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub fn commit(&mut self) -> Result<(), StoreError> {
        let transaction = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            parent.extend(transaction);
        } else {
            for (key, entry) in transaction {
                if let Some(entry) = entry {
                    self.base.insert(key, entry);
                } else {
                    self.base.remove(&key);
                }
            }
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), StoreError> {
        self.transactions
            .pop()
            .map(|_| ())
            .ok_or(StoreError::NoActiveTransaction)
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }

    fn live_entry(&self, key: &str, now: u64) -> Option<&Entry> {
        let change = self
            .transactions
            .iter()
            .rev()
            .find_map(|transaction| transaction.get(key));

        let entry = match change {
            Some(entry) => entry.as_ref(),
            None => self.base.get(key),
        };

        entry.filter(|entry| is_live(entry, now))
    }

    fn live_entries(&self, prefix: &str) -> impl Iterator<Item = &Entry> {
        let now = self.clock.now_ms();
        let mut entries: BTreeMap<_, _> = self
            .base
            .range::<str, _>((Included(prefix), Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .collect();

        for transaction in &self.transactions {
            let changes = transaction
                .range::<str, _>((Included(prefix), Unbounded))
                .take_while(|(key, _)| key.starts_with(prefix));

            for (key, entry) in changes {
                if let Some(entry) = entry {
                    entries.insert(key, entry);
                } else {
                    entries.remove(key);
                }
            }
        }

        entries
            .into_values()
            .filter(move |entry| is_live(entry, now))
    }

    fn remove(&mut self, key: &str) {
        if let Some(transaction) = self.transactions.last_mut() {
            transaction.insert(key.to_owned(), None);
        } else {
            self.base.remove(key);
        }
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

fn is_live(entry: &Entry, now: u64) -> bool {
    entry.meta.expires_at_ms.map_or(true, |expiry| now < expiry)
}
