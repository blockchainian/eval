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
        let now_ms = self.clock.now_ms();
        let version = self
            .live_entry(&key, now_ms)
            .map(|entry| entry.meta.version);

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
            expires_at_ms: options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl)),
        };
        let entry = Entry {
            key: key.clone(),
            value,
            meta: meta.clone(),
        };
        self.write(key, Some(entry));
        Ok(meta)
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        validate_key(key)?;
        if self.live_entry(key, self.clock.now_ms()).is_none() {
            return Ok(false);
        }
        self.write(key.to_owned(), None);
        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        validate_key(key)?;
        let actual = self
            .live_entry(key, self.clock.now_ms())
            .map(|entry| entry.meta.version);
        check_version(key, expected_version, actual)?;
        self.write(key.to_owned(), None);
        Ok(true)
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }
        let now_ms = self.clock.now_ms();
        self.visible_entries(prefix, now_ms)
            .take(limit.unwrap_or(usize::MAX))
            .cloned()
            .collect()
    }

    pub fn len(&self) -> usize {
        self.visible_entries("", self.clock.now_ms()).count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();
        if let Some(layer) = self.transactions.last_mut() {
            let before = layer.len();
            layer.retain(|_, entry| match entry {
                Some(entry) => is_live(entry, now_ms),
                None => true,
            });
            before - layer.len()
        } else {
            let before = self.base.len();
            self.base.retain(|_, entry| is_live(entry, now_ms));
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
        for (key, entry) in layer {
            self.write(key, entry);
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

    fn write(&mut self, key: String, entry: Option<Entry>) {
        if let Some(layer) = self.transactions.last_mut() {
            layer.insert(key, entry);
        } else if let Some(entry) = entry {
            self.base.insert(key, entry);
        } else {
            self.base.remove(&key);
        }
    }

    fn live_entry(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        let entry = self
            .transactions
            .iter()
            .rev()
            .find_map(|layer| layer.get(key))
            .map_or_else(|| self.base.get(key), Option::as_ref);
        entry.filter(|entry| is_live(entry, now_ms))
    }

    fn visible_entries<'a>(
        &'a self,
        prefix: &'a str,
        now_ms: u64,
    ) -> Box<dyn Iterator<Item = &'a Entry> + 'a> {
        let base_entries = entries_with_prefix(&self.base, prefix);
        if self.transactions.is_empty() {
            return Box::new(
                base_entries
                    .map(|(_, entry)| entry)
                    .filter(move |entry| is_live(entry, now_ms)),
            );
        }

        let mut visible: BTreeMap<&str, &Entry> = base_entries
            .filter(|(_, entry)| is_live(entry, now_ms))
            .map(|(key, entry)| (key.as_str(), entry))
            .collect();
        for layer in &self.transactions {
            for (key, entry) in entries_with_prefix(layer, prefix) {
                match entry {
                    Some(entry) if is_live(entry, now_ms) => {
                        visible.insert(key, entry);
                    }
                    _ => {
                        visible.remove(key.as_str());
                    }
                }
            }
        }
        Box::new(visible.into_values())
    }
}

fn entries_with_prefix<'a, V>(
    entries: &'a BTreeMap<String, V>,
    prefix: &'a str,
) -> impl Iterator<Item = (&'a String, &'a V)> + 'a {
    entries
        .range::<str, _>((Included(prefix), Unbounded))
        .take_while(move |(key, _)| key.starts_with(prefix))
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

fn is_live(entry: &Entry, now_ms: u64) -> bool {
    match entry.meta.expires_at_ms {
        Some(expires_at_ms) => now_ms < expires_at_ms,
        None => true,
    }
}
