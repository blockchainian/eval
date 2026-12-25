use std::collections::BTreeMap;

use crate::clock::{Clock, SystemClock};
use crate::entry::{Entry, WriteMetadata, WriteOptions};
use crate::error::{KvError, KvResult};
use crate::transaction::{
    count_merged_live, has_any_merged_live, scan_merged_prefix, PendingChange, TransactionLayer,
};

#[derive(Debug, Clone)]
pub struct KvStore<C = SystemClock> {
    clock: C,
    entries: BTreeMap<String, Entry>,
    transactions: Vec<TransactionLayer>,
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
            clock,
            entries: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> KvResult<Option<Entry>> {
        validate_key(key)?;
        let now_ms = self.clock.now_ms();

        Ok(self.resolve_live_entry(key, now_ms).cloned())
    }

    pub fn put(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
    ) -> KvResult<WriteMetadata> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> KvResult<WriteMetadata> {
        let key = key.into();
        validate_key(&key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self.resolve_live_entry(&key, now_ms).map(|entry| entry.version);

        check_write_preconditions(&key, live_version, options)?;

        let version = match live_version {
            Some(current_version) => current_version.saturating_add(1),
            None => 1,
        };
        let expires_at_ms = options
            .ttl_ms
            .map(|ttl_ms| now_ms.saturating_add(ttl_ms));

        let entry = Entry {
            key,
            value: value.into(),
            version,
            expires_at_ms,
        };

        self.apply_put(entry);

        Ok(WriteMetadata {
            version,
            expires_at_ms,
        })
    }

    pub fn delete(&mut self, key: &str) -> KvResult<bool> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        if self.resolve_live_entry(key, now_ms).is_none() {
            return Ok(false);
        }

        self.apply_delete(key);
        Ok(true)
    }

    pub fn delete_if_version(&mut self, key: &str, expected_version: u64) -> KvResult<bool> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self.resolve_live_entry(key, now_ms).map(|entry| entry.version);

        if live_version != Some(expected_version) {
            return Err(KvError::VersionMismatch {
                key: key.to_string(),
                expected: expected_version,
                actual: live_version,
            });
        }

        self.apply_delete(key);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.clock.now_ms();
        scan_merged_prefix(&self.entries, &self.transactions, prefix, now_ms, limit)
    }

    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();
        count_merged_live(&self.entries, &self.transactions, now_ms)
    }

    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.now_ms();
        !has_any_merged_live(&self.entries, &self.transactions, now_ms)
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if let Some((active_layer, outer_layers)) = self.transactions.split_last_mut() {
            let entries = &self.entries;
            return active_layer.purge_expired(now_ms, |key| {
                has_entry_in_outer_scopes(entries, outer_layers, key)
            });
        }

        let initial_len = self.entries.len();
        self.entries.retain(|_, entry| !entry.is_expired(now_ms));
        initial_len - self.entries.len()
    }

    pub fn begin_transaction(&mut self) {
        self.transactions.push(TransactionLayer::new());
    }

    pub fn commit_transaction(&mut self) -> KvResult<()> {
        let committed = self
            .transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            committed.merge_into_parent(parent);
        } else {
            committed.merge_into_base(&mut self.entries);
        }

        Ok(())
    }

    pub fn rollback_transaction(&mut self) -> KvResult<()> {
        self.transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;
        Ok(())
    }

    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    fn resolve_live_entry(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        for layer in self.transactions.iter().rev() {
            if let Some(change) = layer.get(key) {
                return match change {
                    PendingChange::Put(entry) if !entry.is_expired(now_ms) => Some(entry),
                    PendingChange::Put(_) | PendingChange::Delete => None,
                };
            }
        }

        self.entries
            .get(key)
            .filter(|entry| !entry.is_expired(now_ms))
    }

    fn apply_put(&mut self, entry: Entry) {
        if let Some(active_layer) = self.transactions.last_mut() {
            active_layer.record_put(entry);
        } else {
            self.entries.insert(entry.key.clone(), entry);
        }
    }

    fn apply_delete(&mut self, key: &str) {
        if let Some((active_layer, outer_layers)) = self.transactions.split_last_mut() {
            if has_entry_in_outer_scopes(&self.entries, outer_layers, key) {
                active_layer.record_delete(key.to_string());
            } else {
                active_layer.remove_key(key);
            }
        } else {
            self.entries.remove(key);
        }
    }
}

fn validate_key(key: &str) -> KvResult<()> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }

    Ok(())
}

fn check_write_preconditions(
    key: &str,
    live_version: Option<u64>,
    options: WriteOptions,
) -> KvResult<()> {
    if options.only_if_absent && live_version.is_some() {
        return Err(KvError::KeyAlreadyExists {
            key: key.to_string(),
        });
    }

    if options.only_if_present && live_version.is_none() {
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

fn has_entry_in_outer_scopes(
    base: &BTreeMap<String, Entry>,
    outer_layers: &[TransactionLayer],
    key: &str,
) -> bool {
    for layer in outer_layers.iter().rev() {
        if let Some(change) = layer.get(key) {
            return matches!(change, PendingChange::Put(_));
        }
    }

    base.contains_key(key)
}
