use std::cmp::Ordering;
use std::collections::btree_map::Range;
use std::collections::{BTreeMap, BinaryHeap};
use std::iter;
use std::ops::Bound;

use crate::clock::Clock;
use crate::error::StoreError;
use crate::types::{Entry, EntryMeta, SetOptions};

/// In-memory key-value store with per-key expiration, versioning and nested transactions.
pub struct KvStore<C: Clock> {
    clock: C,
    /// Committed state. Deletes remove keys outright, so it never holds `Slot::Deleted`.
    base: Layer,
    /// Uncommitted changes of each active transaction, outermost first.
    transactions: Vec<Layer>,
}

impl<C: Clock> KvStore<C> {
    pub fn new(clock: C) -> Self {
        Self {
            clock,
            base: Layer::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    // Reads

    pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError> {
        reject_empty_key(key)?;

        let live_record = self.find_live_record(key, self.clock.now_ms());
        Ok(live_record.map(|record| record.to_entry(key)))
    }

    /// Returns live entries whose key starts with `prefix`, in key order.
    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.live_records(prefix)
            .take(limit.unwrap_or(usize::MAX))
            .map(|(key, record)| record.to_entry(key))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.live_records("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.live_records("").next().is_none()
    }

    // Writes

    /// Writes `value` if every precondition in `options` holds; otherwise changes nothing.
    pub fn set(
        &mut self,
        key: impl Into<String>,
        value: Vec<u8>,
        options: SetOptions,
    ) -> Result<EntryMeta, StoreError> {
        let key = key.into();
        reject_empty_key(&key)?;

        let now_ms = self.clock.now_ms();
        let live_version = self.find_live_version(&key, now_ms);

        // Check preconditions
        if options.only_if_absent && live_version.is_some() {
            return Err(StoreError::KeyAlreadyExists { key });
        }
        if options.only_if_present && live_version.is_none() {
            return Err(StoreError::KeyNotFound { key });
        }
        if let Some(expected_version) = options.expected_version {
            require_version(&key, expected_version, live_version)?;
        }

        // Write the new record
        let meta = EntryMeta {
            version: live_version.map_or(1, |version| version + 1),
            expires_at_ms: options.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms)),
        };
        let record = Record {
            value,
            meta: meta.clone(),
        };
        self.innermost_layer_mut().insert(key, Slot::Stored(record));

        Ok(meta)
    }

    /// Returns whether a live entry existed and was removed.
    pub fn delete(&mut self, key: &str) -> Result<bool, StoreError> {
        reject_empty_key(key)?;

        let live_version = self.find_live_version(key, self.clock.now_ms());
        if live_version.is_none() {
            return Ok(false);
        }

        self.remove_from_view(key);
        Ok(true)
    }

    pub fn delete_if_version(
        &mut self,
        key: &str,
        expected_version: u64,
    ) -> Result<bool, StoreError> {
        reject_empty_key(key)?;

        let live_version = self.find_live_version(key, self.clock.now_ms());
        require_version(key, expected_version, live_version)?;

        self.remove_from_view(key);
        Ok(true)
    }

    /// Drops expired entries held by the innermost transaction, or by the base store when no
    /// transaction is active, and returns how many were dropped.
    pub fn purge_expired(&mut self) -> usize {
        let now_ms = self.clock.now_ms();

        let Some(transaction) = self.transactions.last_mut() else {
            let stored_count = self.base.len();
            self.base.retain(|_, slot| !slot.is_expired_at(now_ms));
            return stored_count - self.base.len();
        };

        // Leave a tombstone behind, or an older entry in an outer layer would reappear.
        let mut purged_count = 0;
        for slot in transaction.values_mut() {
            if slot.is_expired_at(now_ms) {
                *slot = Slot::Deleted;
                purged_count += 1;
            }
        }
        purged_count
    }

    // Transactions

    pub fn begin(&mut self) {
        self.transactions.push(Layer::new());
    }

    /// Merges the innermost transaction into its parent, or into the base store if it has none.
    pub fn commit(&mut self) -> Result<(), StoreError> {
        let committed = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            parent.extend(committed);
            return Ok(());
        }

        for (key, slot) in committed {
            match slot {
                Slot::Stored(_) => {
                    self.base.insert(key, slot);
                }
                Slot::Deleted => {
                    self.base.remove(&key);
                }
            }
        }
        Ok(())
    }

    /// Discards the innermost transaction.
    pub fn rollback(&mut self) -> Result<(), StoreError> {
        match self.transactions.pop() {
            Some(_) => Ok(()),
            None => Err(StoreError::NoActiveTransaction),
        }
    }

    pub fn tx_depth(&self) -> usize {
        self.transactions.len()
    }

    // Layer access

    fn layers_outermost_first(&self) -> impl DoubleEndedIterator<Item = &Layer> {
        iter::once(&self.base).chain(&self.transactions)
    }

    fn innermost_layer_mut(&mut self) -> &mut Layer {
        self.transactions.last_mut().unwrap_or(&mut self.base)
    }

    fn find_live_record(&self, key: &str, now_ms: u64) -> Option<&Record> {
        let visible_slot = self
            .layers_outermost_first()
            .rev()
            .find_map(|layer| layer.get(key))?;

        visible_slot.live_record_at(now_ms)
    }

    fn find_live_version(&self, key: &str, now_ms: u64) -> Option<u64> {
        let live_record = self.find_live_record(key, now_ms)?;
        Some(live_record.meta.version)
    }

    fn live_records<'a>(&'a self, prefix: &'a str) -> impl Iterator<Item = (&'a str, &'a Record)> {
        let now_ms = self.clock.now_ms();

        VisibleSlots::new(self.layers_outermost_first(), prefix)
            .filter_map(move |(key, slot)| Some((key, slot.live_record_at(now_ms)?)))
    }

    fn remove_from_view(&mut self, key: &str) {
        match self.transactions.last_mut() {
            Some(transaction) => {
                transaction.insert(key.to_owned(), Slot::Deleted);
            }
            None => {
                self.base.remove(key);
            }
        }
    }
}

fn reject_empty_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }
    Ok(())
}

fn require_version(
    key: &str,
    expected_version: u64,
    live_version: Option<u64>,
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

/// The keys written or deleted at one nesting level.
type Layer = BTreeMap<String, Slot>;

/// What a layer knows about a key. Either variant shadows the same key in outer layers.
enum Slot {
    Stored(Record),
    Deleted,
}

impl Slot {
    fn live_record_at(&self, now_ms: u64) -> Option<&Record> {
        match self {
            Self::Stored(record) if !record.is_expired_at(now_ms) => Some(record),
            Self::Stored(_) | Self::Deleted => None,
        }
    }

    fn is_expired_at(&self, now_ms: u64) -> bool {
        match self {
            Self::Stored(record) => record.is_expired_at(now_ms),
            Self::Deleted => false,
        }
    }
}

struct Record {
    value: Vec<u8>,
    meta: EntryMeta,
}

impl Record {
    fn is_expired_at(&self, now_ms: u64) -> bool {
        self.meta
            .expires_at_ms
            .is_some_and(|expires_at_ms| now_ms >= expires_at_ms)
    }

    fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            meta: self.meta.clone(),
        }
    }
}

/// Lazily merges layers in key order, yielding only the innermost slot of each key.
struct VisibleSlots<'a> {
    prefix: &'a str,
    cursors: BinaryHeap<LayerCursor<'a>>,
    last_key: Option<&'a str>,
}

impl<'a> VisibleSlots<'a> {
    fn new(layers_outermost_first: impl Iterator<Item = &'a Layer>, prefix: &'a str) -> Self {
        let from_prefix = (Bound::Included(prefix), Bound::Unbounded);
        let cursors = layers_outermost_first
            .enumerate()
            .filter_map(|(depth, layer)| {
                LayerCursor::from_next_slot(depth, layer.range::<str, _>(from_prefix), prefix)
            })
            .collect();

        Self {
            prefix,
            cursors,
            last_key: None,
        }
    }
}

impl<'a> Iterator for VisibleSlots<'a> {
    type Item = (&'a str, &'a Slot);

    fn next(&mut self) -> Option<Self::Item> {
        loop {
            let LayerCursor {
                key,
                slot,
                depth,
                remaining,
            } = self.cursors.pop()?;

            let next_cursor = LayerCursor::from_next_slot(depth, remaining, self.prefix);
            self.cursors.extend(next_cursor);

            // The innermost slot of a key comes first, so any repeat is shadowed.
            if self.last_key != Some(key) {
                self.last_key = Some(key);
                return Some((key, slot));
            }
        }
    }
}

/// Position within one layer: the current slot and the ones after it.
struct LayerCursor<'a> {
    key: &'a str,
    slot: &'a Slot,
    depth: usize,
    remaining: Range<'a, String, Slot>,
}

impl<'a> LayerCursor<'a> {
    /// Returns `None` once the layer has no more keys starting with `prefix`.
    fn from_next_slot(
        depth: usize,
        mut remaining: Range<'a, String, Slot>,
        prefix: &str,
    ) -> Option<Self> {
        let (key, slot) = remaining.next()?;
        if !key.starts_with(prefix) {
            return None;
        }

        Some(Self {
            key,
            slot,
            depth,
            remaining,
        })
    }
}

/// `BinaryHeap` pops the greatest cursor: the smallest key, and the innermost layer among ties.
impl Ord for LayerCursor<'_> {
    fn cmp(&self, other: &Self) -> Ordering {
        other
            .key
            .cmp(self.key)
            .then_with(|| self.depth.cmp(&other.depth))
    }
}

impl PartialOrd for LayerCursor<'_> {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

impl PartialEq for LayerCursor<'_> {
    fn eq(&self, other: &Self) -> bool {
        self.cmp(other) == Ordering::Equal
    }
}

impl Eq for LayerCursor<'_> {}
