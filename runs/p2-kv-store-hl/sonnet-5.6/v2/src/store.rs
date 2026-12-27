use std::collections::{BTreeMap, BTreeSet};
use std::ops::Bound;

use crate::{Clock, Entry, KvError, SetOptions, SystemClock, WriteMetadata};

/// In-memory key-value store with nested transactions.
///
/// Each key holds a stack of revisions, one per transaction depth that changed it,
/// so the visible state is always the top revision and lookups do not slow down
/// as transactions nest.
#[derive(Debug, Default)]
pub struct KvStore<C: Clock = SystemClock> {
    clock: C,
    revision_stack_by_key: BTreeMap<String, Vec<Revision>>,
    /// Keys changed by each open transaction, outermost first.
    changed_keys_by_transaction: Vec<BTreeSet<String>>,
    /// Number of keys whose top revision holds a record, expired or not.
    visible_record_count: usize,
    /// `(expires_at_ms, key)` of every visible record that has a TTL.
    visible_expiry_index: BTreeSet<(u64, String)>,
}

#[derive(Debug)]
struct Revision {
    /// Transaction depth that wrote this revision; 0 is the committed store.
    depth: usize,
    /// `None` is a deletion shadowing the revisions below.
    record: Option<Record>,
}

#[derive(Debug)]
struct Record {
    value: Vec<u8>,
    version: u64,
    expires_at_ms: Option<u64>,
}

impl Record {
    fn is_live(&self, now_ms: u64) -> bool {
        self.expires_at_ms
            .map_or(true, |expires_at_ms| now_ms < expires_at_ms)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            version: self.version,
            expires_at_ms: self.expires_at_ms,
        }
    }
}

impl KvStore {
    /// Creates an empty store driven by system time.
    pub fn new() -> Self {
        Self::default()
    }
}

impl<C: Clock> KvStore<C> {
    /// Creates an empty store driven by the given clock.
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            revision_stack_by_key: BTreeMap::new(),
            changed_keys_by_transaction: Vec::new(),
            visible_record_count: 0,
            visible_expiry_index: BTreeSet::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let live_record = self.find_live_record(key, now_ms);
        Ok(live_record.map(|record| record.to_entry(key)))
    }

    /// Writes a non-expiring value unconditionally.
    pub fn set(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
    ) -> Result<WriteMetadata, KvError> {
        self.set_with(key, value, SetOptions::default())
    }

    /// Writes a value if every precondition in `options` holds.
    pub fn set_with(
        &mut self,
        key: &str,
        value: impl Into<Vec<u8>>,
        options: SetOptions,
    ) -> Result<WriteMetadata, KvError> {
        validate_key(key)?;
        // Run caller code before inspecting state.
        let value = value.into();
        let now_ms = self.clock.now_ms();

        let live_version = self
            .find_live_record(key, now_ms)
            .map(|record| record.version);
        check_preconditions(key, live_version, options)?;

        let metadata = WriteMetadata {
            version: live_version.map_or(1, |version| version.saturating_add(1)),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };
        let record = Record {
            value,
            version: metadata.version,
            expires_at_ms: metadata.expires_at_ms,
        };
        self.write_revision(key, Some(record));
        Ok(metadata)
    }

    /// Removes a live key, returning whether one existed.
    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        if self.find_live_record(key, now_ms).is_none() {
            return Ok(false);
        }
        self.write_revision(key, None);
        Ok(true)
    }

    /// Removes a key only if its live version equals `expected_version`.
    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, KvError> {
        validate_key(key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self
            .find_live_record(key, now_ms)
            .map(|record| record.version);
        check_version(key, live_version, expected_version)?;

        self.write_revision(key, None);
        Ok(true)
    }

    /// Returns live entries starting with `prefix` in key order.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        let now_ms = self.clock.now_ms();
        let from_prefix = (Bound::Included(prefix), Bound::Unbounded);

        self.revision_stack_by_key
            .range::<str, _>(from_prefix)
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter_map(|(key, revision_stack)| {
                let record = revision_stack.last()?.record.as_ref()?;
                record.is_live(now_ms).then(|| record.to_entry(key))
            })
            .take(limit.unwrap_or(usize::MAX))
            .collect()
    }

    /// Number of live keys in the current view.
    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();
        self.visible_record_count - self.expired_index_entries(now_ms).count()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Removes expired entries at the current scope and returns how many were removed.
    ///
    /// Inside a transaction the removal is a deletion owned by that transaction,
    /// so older values stay shadowed.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();
        let expired_keys: Vec<String> = self
            .expired_index_entries(now_ms)
            .map(|(_, key)| key.clone())
            .collect();

        for key in &expired_keys {
            self.write_revision(key, None);
        }
        expired_keys.len()
    }

    pub fn begin(&mut self) {
        self.changed_keys_by_transaction.push(BTreeSet::new());
    }

    /// Merges the innermost transaction into its parent.
    pub fn commit(&mut self) -> Result<(), KvError> {
        let changed_keys = self
            .changed_keys_by_transaction
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;
        let parent_depth = self.transaction_depth();

        for key in changed_keys {
            let Some(revision_stack) = self.revision_stack_by_key.get_mut(&key) else {
                continue;
            };
            let Some(mut committed_revision) = revision_stack.pop() else {
                continue;
            };
            committed_revision.depth = parent_depth;

            // Replace the parent's own revision of this key, if it has one.
            if revision_stack
                .last()
                .is_some_and(|revision| revision.depth == parent_depth)
            {
                revision_stack.pop();
            }
            revision_stack.push(committed_revision);

            if let Some(parent_changed_keys) = self.changed_keys_by_transaction.last_mut() {
                parent_changed_keys.insert(key);
            } else {
                self.discard_committed_deletion(&key);
            }
        }
        Ok(())
    }

    /// Discards the innermost transaction's changes.
    pub fn rollback(&mut self) -> Result<(), KvError> {
        let changed_keys = self
            .changed_keys_by_transaction
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        for key in changed_keys {
            let Some(revision_stack) = self.revision_stack_by_key.get_mut(&key) else {
                continue;
            };
            let discarded_revision = revision_stack.pop();
            let restored_revision = revision_stack.last();

            let discarded_record = discarded_revision
                .as_ref()
                .and_then(|revision| revision.record.as_ref());
            let restored_record = restored_revision.and_then(|revision| revision.record.as_ref());
            untrack_record(
                &mut self.visible_record_count,
                &mut self.visible_expiry_index,
                &key,
                discarded_record,
            );
            track_record(
                &mut self.visible_record_count,
                &mut self.visible_expiry_index,
                &key,
                restored_record,
            );

            if revision_stack.is_empty() {
                self.revision_stack_by_key.remove(&key);
            }
        }
        Ok(())
    }

    pub fn transaction_depth(&self) -> usize {
        self.changed_keys_by_transaction.len()
    }

    fn find_live_record(&self, key: &str, now_ms: u64) -> Option<&Record> {
        let top_revision = self.revision_stack_by_key.get(key)?.last()?;
        top_revision
            .record
            .as_ref()
            .filter(|record| record.is_live(now_ms))
    }

    fn expired_index_entries(&self, now_ms: u64) -> impl Iterator<Item = &(u64, String)> {
        self.visible_expiry_index
            .iter()
            .take_while(move |(expires_at_ms, _)| *expires_at_ms <= now_ms)
    }

    /// Makes `record` the visible state of `key` at the current depth.
    fn write_revision(&mut self, key: &str, record: Option<Record>) {
        let depth = self.transaction_depth();
        let revision_stack = self
            .revision_stack_by_key
            .entry(key.to_owned())
            .or_default();

        let shadowed_record = revision_stack
            .last()
            .and_then(|revision| revision.record.as_ref());
        untrack_record(
            &mut self.visible_record_count,
            &mut self.visible_expiry_index,
            key,
            shadowed_record,
        );
        track_record(
            &mut self.visible_record_count,
            &mut self.visible_expiry_index,
            key,
            record.as_ref(),
        );

        match revision_stack.last_mut() {
            Some(revision) if revision.depth == depth => revision.record = record,
            _ => revision_stack.push(Revision { depth, record }),
        }

        if let Some(changed_keys) = self.changed_keys_by_transaction.last_mut() {
            changed_keys.insert(key.to_owned());
        } else {
            self.discard_committed_deletion(key);
        }
    }

    /// Frees a key whose committed state is a deletion.
    fn discard_committed_deletion(&mut self, key: &str) {
        let is_committed_deletion = self
            .revision_stack_by_key
            .get(key)
            .and_then(|revision_stack| revision_stack.last())
            .is_some_and(|revision| revision.depth == 0 && revision.record.is_none());

        if is_committed_deletion {
            self.revision_stack_by_key.remove(key);
        }
    }
}

// These take individual fields so callers can keep a revision stack borrowed.
fn track_record(
    visible_record_count: &mut usize,
    visible_expiry_index: &mut BTreeSet<(u64, String)>,
    key: &str,
    record: Option<&Record>,
) {
    let Some(record) = record else {
        return;
    };
    *visible_record_count += 1;
    if let Some(expires_at_ms) = record.expires_at_ms {
        visible_expiry_index.insert((expires_at_ms, key.to_owned()));
    }
}

fn untrack_record(
    visible_record_count: &mut usize,
    visible_expiry_index: &mut BTreeSet<(u64, String)>,
    key: &str,
    record: Option<&Record>,
) {
    let Some(record) = record else {
        return;
    };
    *visible_record_count -= 1;
    if let Some(expires_at_ms) = record.expires_at_ms {
        visible_expiry_index.remove(&(expires_at_ms, key.to_owned()));
    }
}

fn validate_key(key: &str) -> Result<(), KvError> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }
    Ok(())
}

/// Checks write preconditions in their order of precedence.
fn check_preconditions(
    key: &str,
    live_version: Option<u64>,
    options: SetOptions,
) -> Result<(), KvError> {
    if options.only_if_absent && live_version.is_some() {
        return Err(KvError::KeyAlreadyExists {
            key: key.to_owned(),
        });
    }
    if options.only_if_present && live_version.is_none() {
        return Err(KvError::KeyNotFound {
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
) -> Result<(), KvError> {
    if live_version != Some(expected_version) {
        return Err(KvError::VersionMismatch {
            key: key.to_owned(),
            expected: expected_version,
            actual: live_version,
        });
    }
    Ok(())
}
