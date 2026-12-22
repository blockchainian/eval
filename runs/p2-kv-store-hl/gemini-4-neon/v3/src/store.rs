use std::cmp::Ordering;
use std::collections::btree_map::Range;
use std::collections::{BTreeMap, BinaryHeap};
use std::ops::Bound;

use crate::clock::{Clock, SystemClock};
use crate::error::KvError;
use crate::model::{Entry, WriteMetadata, WriteOptions};

#[derive(Debug, Clone)]
enum TxOp {
    Put(Entry),
    Delete,
}

/// Transactional in-memory key-value store with per-key TTL, versioning, and prefix scans.
#[derive(Debug)]
pub struct KvStore<C = SystemClock> {
    clock: C,
    base: BTreeMap<String, Entry>,
    transactions: Vec<BTreeMap<String, TxOp>>,
}

impl KvStore<SystemClock> {
    /// Creates an empty store backed by the real system clock.
    pub fn new() -> Self {
        Self::with_clock(SystemClock::new())
    }
}

impl<C: Clock + Default> Default for KvStore<C> {
    fn default() -> Self {
        Self::with_clock(C::default())
    }
}

impl<C: Clock> KvStore<C> {
    /// Creates an empty store using the provided clock implementation.
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            base: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    /// Returns a shared reference to the store's clock.
    pub fn clock(&self) -> &C {
        &self.clock
    }

    /// Returns the current timestamp in milliseconds from the store's clock.
    pub fn now_ms(&self) -> u64 {
        self.clock.now_ms()
    }

    /// Reads the currently visible live entry for `key`.
    pub fn get(&self, key: &str) -> Result<Option<Entry>, KvError> {
        validate_non_empty_key(key)?;
        let now_ms = self.clock.now_ms();
        Ok(self.lookup_live(key, now_ms).cloned())
    }

    /// Unconditionally writes `value` at `key` with no TTL.
    pub fn put(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
    ) -> Result<WriteMetadata, KvError> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    /// Writes `value` at `key` using the specified TTL and preconditions.
    pub fn put_with_options(
        &mut self,
        key: impl Into<String>,
        value: impl Into<Vec<u8>>,
        options: WriteOptions,
    ) -> Result<WriteMetadata, KvError> {
        let key = key.into();
        validate_non_empty_key(&key)?;

        let now_ms = self.clock.now_ms();
        let existing_version = self.lookup_live(&key, now_ms).map(|entry| entry.version);

        // Precondition precedence: empty key -> only_if_absent -> only_if_present -> expected_version.
        if options.only_if_absent && existing_version.is_some() {
            return Err(KvError::KeyAlreadyExists { key });
        }

        if options.only_if_present && existing_version.is_none() {
            return Err(KvError::KeyNotFound { key });
        }

        if let Some(expected) = options.expected_version {
            if existing_version != Some(expected) {
                return Err(KvError::VersionMismatch {
                    key,
                    expected,
                    actual: existing_version,
                });
            }
        }

        let version = match existing_version {
            Some(current_version) => current_version.saturating_add(1),
            None => 1,
        };
        let expires_at = options.ttl_ms.map(|ttl| now_ms.saturating_add(ttl));

        let entry = Entry {
            key: key.clone(),
            value: value.into(),
            version,
            expires_at,
        };

        if let Some(active_tx) = self.transactions.last_mut() {
            active_tx.insert(key, TxOp::Put(entry));
        } else {
            self.base.insert(key, entry);
        }

        Ok(WriteMetadata {
            version,
            expires_at,
        })
    }

    /// Deletes `key` if a live entry exists, returning `true` if removed and `false` otherwise.
    pub fn delete(&mut self, key: &str) -> Result<bool, KvError> {
        validate_non_empty_key(key)?;
        let now_ms = self.clock.now_ms();

        if self.lookup_live(key, now_ms).is_none() {
            return Ok(false);
        }

        self.apply_delete(key);
        Ok(true)
    }

    /// Deletes `key` only if a live entry exists with `expected_version`.
    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, KvError> {
        validate_non_empty_key(key)?;
        let now_ms = self.clock.now_ms();

        let actual = self.lookup_live(key, now_ms).map(|entry| entry.version);
        if actual != Some(expected_version) {
            return Err(KvError::VersionMismatch {
                key: key.to_string(),
                expected: expected_version,
                actual,
            });
        }

        self.apply_delete(key);
        Ok(true)
    }

    /// Scans all currently live entries whose keys start with `prefix` in lexicographical order.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let now_ms = self.clock.now_ms();
        let iter = self.visible_entries(prefix, now_ms);

        match limit {
            Some(max_entries) => iter.take(max_entries).cloned().collect(),
            None => iter.cloned().collect(),
        }
    }

    /// Returns the number of currently visible live entries.
    pub fn len(&self) -> usize {
        let now_ms = self.clock.now_ms();
        self.visible_entries("", now_ms).count()
    }

    /// Returns `true` if there are no currently visible live entries.
    pub fn is_empty(&self) -> bool {
        let now_ms = self.clock.now_ms();
        self.visible_entries("", now_ms).next().is_none()
    }

    /// Removes expired entries at the current scope (base store or innermost transaction)
    /// without exposing previously shadowed entries from outer scopes.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        if self.transactions.is_empty() {
            let before = self.base.len();
            self.base.retain(|_, entry| !entry.is_expired(now_ms));
            return before - self.base.len();
        }

        let depth = self.transactions.len();
        let expired_keys: Vec<String> = self.transactions[depth - 1]
            .iter()
            .filter_map(|(key, op)| match op {
                TxOp::Put(entry) if entry.is_expired(now_ms) => Some(key.clone()),
                _ => None,
            })
            .collect();

        let removed_count = expired_keys.len();
        for key in expired_keys {
            if self.has_outer_put(&key, depth - 1) {
                self.transactions[depth - 1].insert(key, TxOp::Delete);
            } else {
                self.transactions[depth - 1].remove(&key);
            }
        }

        removed_count
    }

    /// Starts a new transaction, nested inside any currently active transaction.
    pub fn begin_transaction(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    /// Returns the current transaction nesting depth (`0` when no transaction is active).
    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    /// Commits the innermost active transaction into its parent transaction or the base store.
    pub fn commit_transaction(&mut self) -> Result<(), KvError> {
        let overlay = self
            .transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;

        if let Some(parent_tx) = self.transactions.last_mut() {
            for (key, op) in overlay {
                parent_tx.insert(key, op);
            }
        } else {
            for (key, op) in overlay {
                match op {
                    TxOp::Put(entry) => {
                        self.base.insert(key, entry);
                    }
                    TxOp::Delete => {
                        self.base.remove(&key);
                    }
                }
            }
        }

        Ok(())
    }

    /// Rolls back and discards only the innermost active transaction.
    pub fn rollback_transaction(&mut self) -> Result<(), KvError> {
        self.transactions
            .pop()
            .ok_or(KvError::NoActiveTransaction)?;
        Ok(())
    }

    fn lookup_live(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        for tx in self.transactions.iter().rev() {
            if let Some(op) = tx.get(key) {
                return match op {
                    TxOp::Put(entry) if !entry.is_expired(now_ms) => Some(entry),
                    TxOp::Put(_) | TxOp::Delete => None,
                };
            }
        }

        self.base
            .get(key)
            .filter(|entry| !entry.is_expired(now_ms))
    }

    fn apply_delete(&mut self, key: &str) {
        if self.transactions.is_empty() {
            self.base.remove(key);
            return;
        }

        let depth = self.transactions.len();
        if self.has_outer_put(key, depth - 1) {
            self.transactions[depth - 1].insert(key.to_string(), TxOp::Delete);
        } else {
            self.transactions[depth - 1].remove(key);
        }
    }

    fn has_outer_put(&self, key: &str, outer_tx_count: usize) -> bool {
        for tx in self.transactions[..outer_tx_count].iter().rev() {
            if let Some(op) = tx.get(key) {
                return matches!(op, TxOp::Put(_));
            }
        }

        self.base.contains_key(key)
    }

    fn visible_entries<'a>(&'a self, prefix: &'a str, now_ms: u64) -> VisibleEntries<'a> {
        VisibleEntries::new(&self.base, &self.transactions, prefix, now_ms)
    }
}

fn validate_non_empty_key(key: &str) -> Result<(), KvError> {
    if key.is_empty() {
        return Err(KvError::EmptyKey);
    }
    Ok(())
}

enum LayerCursor<'a> {
    Base(Range<'a, String, Entry>),
    Tx(Range<'a, String, TxOp>),
}

impl<'a> LayerCursor<'a> {
    fn next_matching(&mut self, prefix: &str) -> Option<(&'a str, Option<&'a Entry>)> {
        match self {
            Self::Base(iter) => {
                let (key, entry) = iter.next()?;
                if key.starts_with(prefix) {
                    Some((key.as_str(), Some(entry)))
                } else {
                    None
                }
            }
            Self::Tx(iter) => {
                let (key, op) = iter.next()?;
                if key.starts_with(prefix) {
                    let entry = match op {
                        TxOp::Put(entry) => Some(entry),
                        TxOp::Delete => None,
                    };
                    Some((key.as_str(), entry))
                } else {
                    None
                }
            }
        }
    }
}

struct HeapNode<'a> {
    key: &'a str,
    layer_idx: usize,
    entry: Option<&'a Entry>,
}

impl Eq for HeapNode<'_> {}

impl PartialEq for HeapNode<'_> {
    fn eq(&self, other: &Self) -> bool {
        self.key == other.key && self.layer_idx == other.layer_idx
    }
}

impl Ord for HeapNode<'_> {
    fn cmp(&self, other: &Self) -> Ordering {
        // Min-heap by key; on tie, higher layer_idx (innermost transaction) wins.
        other
            .key
            .cmp(self.key)
            .then_with(|| self.layer_idx.cmp(&other.layer_idx))
    }
}

impl PartialOrd for HeapNode<'_> {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

struct VisibleEntries<'a> {
    prefix: &'a str,
    now_ms: u64,
    cursors: Vec<LayerCursor<'a>>,
    heap: BinaryHeap<HeapNode<'a>>,
}

impl<'a> VisibleEntries<'a> {
    fn new(
        base: &'a BTreeMap<String, Entry>,
        transactions: &'a [BTreeMap<String, TxOp>],
        prefix: &'a str,
        now_ms: u64,
    ) -> Self {
        let mut cursors = Vec::with_capacity(transactions.len() + 1);
        let range_bounds = (Bound::Included(prefix), Bound::Unbounded);
        cursors.push(LayerCursor::Base(base.range::<str, _>(range_bounds)));

        for tx in transactions {
            cursors.push(LayerCursor::Tx(tx.range::<str, _>(range_bounds)));
        }

        let mut heap = BinaryHeap::with_capacity(cursors.len());
        for (layer_idx, cursor) in cursors.iter_mut().enumerate() {
            if let Some((key, entry)) = cursor.next_matching(prefix) {
                heap.push(HeapNode {
                    key,
                    layer_idx,
                    entry,
                });
            }
        }

        Self {
            prefix,
            now_ms,
            cursors,
            heap,
        }
    }

    fn advance_layer(&mut self, layer_idx: usize) {
        if let Some((key, entry)) = self.cursors[layer_idx].next_matching(self.prefix) {
            self.heap.push(HeapNode {
                key,
                layer_idx,
                entry,
            });
        }
    }
}

impl<'a> Iterator for VisibleEntries<'a> {
    type Item = &'a Entry;

    fn next(&mut self) -> Option<Self::Item> {
        while let Some(top) = self.heap.pop() {
            let current_key = top.key;
            self.advance_layer(top.layer_idx);

            // Discard shadowed entries for the same key in outer layers.
            while let Some(peeked) = self.heap.peek() {
                if peeked.key != current_key {
                    break;
                }
                let shadowed = self.heap.pop().expect("peeked node must exist");
                self.advance_layer(shadowed.layer_idx);
            }

            if let Some(entry) = top.entry {
                if !entry.is_expired(self.now_ms) {
                    return Some(entry);
                }
            }
        }

        None
    }
}
