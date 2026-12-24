use std::collections::{BTreeMap, BTreeSet};
use std::ops::Bound;

use crate::clock::{Clock, ManualClock};
use crate::error::StoreError;

/// A live entry as returned by reads and scans.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at: Option<u64>,
}

/// Metadata assigned by a successful write.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WriteMeta {
    pub version: u64,
    pub expires_at: Option<u64>,
}

/// TTL and preconditions of a write. The default is unconditional and non-expiring.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct PutOptions {
    pub ttl_ms: Option<u64>,
    pub if_absent: bool,
    pub if_present: bool,
    pub expected_version: Option<u64>,
}

#[derive(Debug)]
struct Record {
    value: Vec<u8>,
    meta: WriteMeta,
}

impl Record {
    fn is_live(&self, now_ms: u64) -> bool {
        self.meta
            .expires_at
            .map_or(true, |expires_at| now_ms < expires_at)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            version: self.meta.version,
            expires_at: self.meta.expires_at,
        }
    }
}

/// The state of one key as written at one transaction depth.
#[derive(Debug)]
struct Revision {
    depth: usize,
    /// `None` marks a deletion that shadows outer revisions.
    record: Option<Record>,
}

/// An in-memory key-value store with TTLs, versions and nested transactions.
#[derive(Debug)]
pub struct Store {
    clock: Clock,
    /// Non-empty revision stacks ordered by depth; the last one is visible.
    histories: BTreeMap<String, Vec<Revision>>,
    /// For each open transaction, the keys holding a revision at its depth.
    transaction_keys: Vec<Vec<String>>,
    /// Number of visible records, including expired ones.
    record_count: usize,
    /// `(expires_at, key)` of every visible record that has a TTL.
    expirations: BTreeSet<(u64, String)>,
}

impl Default for Store {
    fn default() -> Self {
        Self::new()
    }
}

impl Store {
    /// Creates a store driven by system time.
    pub fn new() -> Self {
        Self::with_clock(Clock::System)
    }

    /// Creates a store driven by `clock`; keep a clone of it to control time.
    pub fn with_manual_clock(clock: ManualClock) -> Self {
        Self::with_clock(Clock::Manual(clock))
    }

    fn with_clock(clock: Clock) -> Self {
        Self {
            clock,
            histories: BTreeMap::new(),
            transaction_keys: Vec::new(),
            record_count: 0,
            expirations: BTreeSet::new(),
        }
    }

    pub fn now_ms(&self) -> u64 {
        self.clock.now_ms()
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        reject_empty_key(key)?;

        let live_record = self.find_live_record(key, self.now_ms());
        Ok(live_record.map(|record| record.to_entry(key)))
    }

    pub fn put(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: PutOptions,
    ) -> Result<WriteMeta, StoreError> {
        reject_empty_key(key)?;
        // Convert first: the conversion is caller code and may take time.
        let value = value.into();

        let now_ms = self.now_ms();
        let live_version = self
            .find_live_record(key, now_ms)
            .map(|record| record.meta.version);
        check_preconditions(key, live_version, options)?;

        let meta = WriteMeta {
            version: live_version.map_or(1, |version| version.saturating_add(1)),
            expires_at: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };
        self.write_record(key, Some(Record { value, meta }));
        Ok(meta)
    }

    /// Returns whether a live entry existed and was removed.
    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        reject_empty_key(key)?;

        let existed = self.find_live_record(key, self.now_ms()).is_some();
        if existed {
            self.write_record(key, None);
        }
        Ok(existed)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        reject_empty_key(key)?;

        let live_version = self
            .find_live_record(key, self.now_ms())
            .map(|record| record.meta.version);
        check_version(key, live_version, expected_version)?;

        self.write_record(key, None);
        Ok(true)
    }

    /// Returns live entries starting with `prefix` in key order, at most `limit`.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.now_ms();
        let from_prefix = (Bound::Included(prefix), Bound::Unbounded);

        self.histories
            .range::<str, _>(from_prefix)
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter_map(|(key, history)| {
                let record = history.last()?.record.as_ref()?;
                record.is_live(now_ms).then(|| (key, record))
            })
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| record.to_entry(key))
            .collect()
    }

    /// Number of live keys in the current view.
    pub fn len(&self) -> usize {
        self.record_count - self.expired_keys(self.now_ms()).count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Removes expired entries written at the current scope and returns how many.
    ///
    /// Inside a transaction, entries belonging to outer scopes are left alone,
    /// and each removed entry stays shadowed by a deletion.
    pub fn purge_expired(&mut self) -> usize {
        let depth = self.depth();
        let purgeable_keys: Vec<String> = self
            .expired_keys(self.now_ms())
            .filter(|key| {
                self.histories
                    .get(*key)
                    .and_then(|history| history.last())
                    .is_some_and(|revision| revision.depth == depth)
            })
            .cloned()
            .collect();

        for key in &purgeable_keys {
            self.write_record(key, None);
        }
        purgeable_keys.len()
    }

    /// Number of open transactions.
    pub fn depth(&self) -> usize {
        self.transaction_keys.len()
    }

    pub fn begin(&mut self) {
        self.transaction_keys.push(Vec::new());
    }

    /// Merges the innermost transaction into its parent.
    pub fn commit(&mut self) -> Result<(), StoreError> {
        let committed_keys = self
            .transaction_keys
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;
        let parent_depth = self.depth();

        for key in committed_keys {
            let Some(history) = self.histories.get_mut(&key) else {
                continue;
            };
            let Some(mut committed) = history.pop() else {
                continue;
            };
            committed.depth = parent_depth;

            if parent_depth == 0 {
                // The committed state replaces whatever the store held.
                history.clear();
                if committed.record.is_some() {
                    history.push(committed);
                } else {
                    self.histories.remove(&key);
                }
            } else if let Some(parent) = history
                .last_mut()
                .filter(|revision| revision.depth == parent_depth)
            {
                *parent = committed;
            } else {
                history.push(committed);
                if let Some(parent_keys) = self.transaction_keys.last_mut() {
                    parent_keys.push(key);
                }
            }
        }
        Ok(())
    }

    /// Discards the innermost transaction.
    pub fn rollback(&mut self) -> Result<(), StoreError> {
        let discarded_keys = self
            .transaction_keys
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        for key in discarded_keys {
            let Some(history) = self.histories.get_mut(&key) else {
                continue;
            };
            let discarded = history.pop().and_then(|revision| revision.record);
            let restored = history.last().and_then(|revision| revision.record.as_ref());
            reindex_record(
                &mut self.record_count,
                &mut self.expirations,
                &key,
                discarded.as_ref(),
                restored,
            );

            if history.is_empty() {
                self.histories.remove(&key);
            }
        }
        Ok(())
    }

    fn find_live_record(&self, key: &str, now_ms: u64) -> Option<&Record> {
        let record = self.histories.get(key)?.last()?.record.as_ref()?;
        record.is_live(now_ms).then_some(record)
    }

    fn expired_keys(&self, now_ms: u64) -> impl Iterator<Item = &String> {
        self.expirations
            .iter()
            .take_while(move |(expires_at, _)| *expires_at <= now_ms)
            .map(|(_, key)| key)
    }

    /// Makes `record` the visible state of `key` at the current depth.
    fn write_record(&mut self, key: &str, record: Option<Record>) {
        let depth = self.depth();
        let history = self.histories.entry(key.to_owned()).or_default();
        reindex_record(
            &mut self.record_count,
            &mut self.expirations,
            key,
            history.last().and_then(|revision| revision.record.as_ref()),
            record.as_ref(),
        );

        match history.last_mut() {
            Some(revision) if revision.depth == depth => revision.record = record,
            _ => {
                history.push(Revision { depth, record });
                if let Some(keys) = self.transaction_keys.last_mut() {
                    keys.push(key.to_owned());
                }
            }
        }

        // Outside transactions there is nothing for a deletion to shadow.
        if depth == 0 && history.last().is_some_and(|revision| revision.record.is_none()) {
            self.histories.remove(key);
        }
    }
}

/// Updates the indexes when the visible record of `key` changes.
fn reindex_record(
    record_count: &mut usize,
    expirations: &mut BTreeSet<(u64, String)>,
    key: &str,
    old: Option<&Record>,
    new: Option<&Record>,
) {
    if let Some(old) = old {
        *record_count -= 1;
        if let Some(expires_at) = old.meta.expires_at {
            expirations.remove(&(expires_at, key.to_owned()));
        }
    }
    if let Some(new) = new {
        *record_count += 1;
        if let Some(expires_at) = new.meta.expires_at {
            expirations.insert((expires_at, key.to_owned()));
        }
    }
}

fn reject_empty_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }
    Ok(())
}

fn check_preconditions(
    key: &str,
    live_version: Option<u64>,
    options: PutOptions,
) -> Result<(), StoreError> {
    if options.if_absent && live_version.is_some() {
        return Err(StoreError::KeyExists {
            key: key.to_owned(),
        });
    }
    if options.if_present && live_version.is_none() {
        return Err(StoreError::KeyNotFound {
            key: key.to_owned(),
        });
    }
    if let Some(expected_version) = options.expected_version {
        check_version(key, live_version, expected_version)?;
    }
    Ok(())
}

fn check_version(
    key: &str,
    live_version: Option<u64>,
    expected_version: u64,
) -> Result<(), StoreError> {
    if live_version != Some(expected_version) {
        return Err(StoreError::VersionMismatch {
            key: key.to_owned(),
            expected: expected_version,
            actual: live_version,
        });
    }
    Ok(())
}
