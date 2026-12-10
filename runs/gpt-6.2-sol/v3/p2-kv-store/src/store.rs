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
            Some(expires_at_ms) => now_ms < expires_at_ms,
            None => true,
        }
    }

    fn entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

pub struct KvStore<C: Clock> {
    clock: C,
    base: BTreeMap<String, Record>,
    // None is a tombstone that hides a key in lower layers.
    transactions: Vec<BTreeMap<String, Option<Record>>>,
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
            .live_record(key, self.clock.now_ms())
            .map(|record| record.entry(key)))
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
        let actual = self
            .live_record(&key, now_ms)
            .map(|record| record.meta.version);
        if options.only_if_absent && actual.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && actual.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected) = options.expected_version {
            check_version(&key, expected, actual)?;
        }

        let meta = EntryMeta {
            version: actual.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl)),
        };
        self.write(
            &key,
            Some(Record {
                value,
                meta: meta.clone(),
            }),
        );
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;
        if self.live_record(key, self.clock.now_ms()).is_none() {
            return Ok(false);
        }

        self.write(key, None);
        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;
        let actual = self
            .live_record(key, self.clock.now_ms())
            .map(|record| record.meta.version);
        check_version(key, expected_version, actual)?;

        self.write(key, None);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        self.live_records(prefix)
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| record.entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.live_records("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();
        if let Some(layer) = self.transactions.last_mut() {
            let before = layer.len();
            layer.retain(|_, change| match change {
                Some(record) => record.is_live(now_ms),
                None => true,
            });
            before - layer.len()
        } else {
            let before = self.base.len();
            self.base.retain(|_, record| record.is_live(now_ms));
            before - self.base.len()
        }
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
                match change {
                    Some(record) => {
                        self.base.insert(key, record);
                    }
                    None => {
                        self.base.remove(&key);
                    }
                }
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

    fn live_record(&self, key: &str, now_ms: u64) -> Option<&Record> {
        for layer in self.transactions.iter().rev() {
            if let Some(change) = layer.get(key) {
                return change.as_ref().filter(|record| record.is_live(now_ms));
            }
        }
        self.base.get(key).filter(|record| record.is_live(now_ms))
    }

    fn live_records(&self, prefix: &str) -> impl Iterator<Item = (&str, &Record)> {
        let now_ms = self.clock.now_ms();
        let bounds = (Included(prefix), Unbounded);
        let mut visible = BTreeMap::new();
        for (key, record) in self
            .base
            .range::<str, _>(bounds)
            .take_while(|(key, _)| key.starts_with(prefix))
        {
            if record.is_live(now_ms) {
                visible.insert(key.as_str(), record);
            }
        }

        for layer in &self.transactions {
            for (key, change) in layer
                .range::<str, _>(bounds)
                .take_while(|(key, _)| key.starts_with(prefix))
            {
                match change {
                    Some(record) if record.is_live(now_ms) => {
                        visible.insert(key.as_str(), record);
                    }
                    _ => {
                        visible.remove(key.as_str());
                    }
                }
            }
        }
        visible.into_iter()
    }

    fn write(&mut self, key: &str, change: Option<Record>) {
        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key.to_owned(), change);
        } else if let Some(record) = change {
            self.base.insert(key.to_owned(), record);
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
