use std::collections::BTreeMap;

use crate::clock::{Clock, SystemClock};
use crate::entry::{Entry, WriteMetadata, WriteOptions};
use crate::error::KvError;
use crate::transaction::TransactionStack;

/// Transactional in-memory key-value store with per-key TTL and versioning.
#[derive(Debug)]
pub struct KvStore<C: Clock = SystemClock> {
    base: BTreeMap<String, Entry>,
    transactions: TransactionStack,
    clock: C,
}

impl KvStore<SystemClock> {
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
    pub fn with_clock(clock: C) -> Self {
        Self {
            base: BTreeMap::new(),
            transactions: TransactionStack::default(),
            clock,
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        if key.is_empty() {
            return Err(KvError::EmptyKey);
        }

        let now_ms = self.clock.now_ms();
        let entry = self
            .transactions
            .resolve(key, &self.base)
            .filter(|entry| !entry.is_expired_at(now_ms))
            .cloned();

        Ok(entry)
    }

    pub fn put(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
    ) -> Result<WriteMetadata, KvError> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, KvError> {
        let key = key.into();
        if key.is_empty() {
            return Err(KvError::EmptyKey);
        }

        let now_ms = self.clock.now_ms();
        let live_version = self
            .transactions
            .resolve(&key, &self.base)
            .filter(|entry| !entry.is_expired_at(now_ms))
            .map(|entry| entry.version);

        if options.only_if_absent && live_version.is_some() {
            return Err(KvError::KeyAlreadyExists { key });
        }

        if options.only_if_present && live_version.is_none() {
            return Err(KvError::KeyNotFound { key });
        }

        if let Some(expected) = options.expected_version {
            if live_version != Some(expected) {
                return Err(KvError::VersionMismatch {
                    key,
                    expected,
                    actual: live_version,
                });
            }
        }

        let version = match live_version {
            Some(current) => current + 1,
            None => 1,
        };
        let expires_at = options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl));

        let entry = Entry {
            key: key.clone(),
            value: value.into(),
            version,
            expires_at,
        };
        self.transactions.record_put(key, entry, &mut self.base);

        Ok(WriteMetadata {
            version,
            expires_at,
        })
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        if key.is_empty() {
            return Err(KvError::EmptyKey);
        }

        let now_ms = self.clock.now_ms();
        let is_live = self
            .transactions
            .resolve(key, &self.base)
            .is_some_and(|entry| !entry.is_expired_at(now_ms));

        if !is_live {
            return Ok(false);
        }

        self.transactions.record_delete(key, &mut self.base);

        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, KvError> {
        if key.is_empty() {
            return Err(KvError::EmptyKey);
        }

        let now_ms = self.clock.now_ms();
        let live_version = self
            .transactions
            .resolve(key, &self.base)
            .filter(|entry| !entry.is_expired_at(now_ms))
            .map(|entry| entry.version);

        if live_version != Some(expected_version) {
            return Err(KvError::VersionMismatch {
                key: key.to_string(),
                expected: expected_version,
                actual: live_version,
            });
        }

        self.transactions.record_delete(key, &mut self.base);

        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.clock.now_ms();

        self.transactions
            .collect_prefix(prefix, now_ms, limit, &self.base)
    }

    pub fn count(&self) -> usize {
        let now_ms = self.clock.now_ms();

        self.transactions.count_live(now_ms, &self.base)
    }

    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.now_ms();

        !self.transactions.has_any_live(now_ms, &self.base)
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        self.transactions.purge_expired(now_ms, &mut self.base)
    }

    pub fn begin(&mut self) {
        self.transactions.begin();
    }

    pub fn commit(&mut self) -> Result<(), KvError> {
        if !self.transactions.commit(&mut self.base) {
            return Err(KvError::NoActiveTransaction);
        }

        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), KvError> {
        if !self.transactions.rollback() {
            return Err(KvError::NoActiveTransaction);
        }

        Ok(())
    }

    pub fn transaction_depth(&self) -> usize {
        self.transactions.depth()
    }
}
