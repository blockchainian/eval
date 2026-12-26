use std::cmp::Ordering;
use std::collections::{BTreeMap, BinaryHeap};
use std::ops::Bound;

use crate::entry::Entry;

#[derive(Debug, Clone)]
pub(crate) enum PendingChange {
    Put(Entry),
    Delete,
}

#[derive(Debug, Default, Clone)]
pub(crate) struct TransactionLayer {
    changes: BTreeMap<String, PendingChange>,
}

impl TransactionLayer {
    pub(crate) fn new() -> Self {
        Self {
            changes: BTreeMap::new(),
        }
    }

    pub(crate) fn get(&self, key: &str) -> Option<&PendingChange> {
        self.changes.get(key)
    }

    pub(crate) fn record_put(&mut self, entry: Entry) {
        self.changes
            .insert(entry.key.clone(), PendingChange::Put(entry));
    }

    pub(crate) fn record_delete(&mut self, key: String) {
        self.changes.insert(key, PendingChange::Delete);
    }

    pub(crate) fn remove_key(&mut self, key: &str) {
        self.changes.remove(key);
    }

    pub(crate) fn merge_into_parent(self, parent: &mut TransactionLayer) {
        for (key, change) in self.changes {
            parent.changes.insert(key, change);
        }
    }

    pub(crate) fn merge_into_base(self, base: &mut BTreeMap<String, Entry>) {
        for (key, change) in self.changes {
            match change {
                PendingChange::Put(entry) => {
                    base.insert(key, entry);
                }
                PendingChange::Delete => {
                    base.remove(&key);
                }
            }
        }
    }

    pub(crate) fn purge_expired(
        &mut self,
        now_ms: u64,
        has_outer_entry: impl Fn(&str) -> bool,
    ) -> usize {
        let expired_keys: Vec<String> = self
            .changes
            .iter()
            .filter_map(|(key, change)| match change {
                PendingChange::Put(entry) if entry.is_expired(now_ms) => Some(key.clone()),
                _ => None,
            })
            .collect();

        let removed_count = expired_keys.len();

        for key in expired_keys {
            if has_outer_entry(&key) {
                self.changes.insert(key, PendingChange::Delete);
            } else {
                self.changes.remove(&key);
            }
        }

        removed_count
    }
}

enum ScopeIter<'a> {
    Base(std::collections::btree_map::Range<'a, String, Entry>),
    Layer(std::collections::btree_map::Range<'a, String, PendingChange>),
}

impl<'a> ScopeIter<'a> {
    fn next_with_prefix(&mut self, prefix: &str) -> Option<(&'a str, Option<&'a Entry>)> {
        match self {
            ScopeIter::Base(iter) => {
                let (key, entry) = iter.next()?;
                if key.starts_with(prefix) {
                    Some((key.as_str(), Some(entry)))
                } else {
                    None
                }
            }
            ScopeIter::Layer(iter) => {
                let (key, change) = iter.next()?;
                if !key.starts_with(prefix) {
                    return None;
                }

                let entry = match change {
                    PendingChange::Put(entry) => Some(entry),
                    PendingChange::Delete => None,
                };
                Some((key.as_str(), entry))
            }
        }
    }
}

struct HeapCursor<'a> {
    key: &'a str,
    scope_id: usize,
    entry: Option<&'a Entry>,
}

impl PartialEq for HeapCursor<'_> {
    fn eq(&self, other: &Self) -> bool {
        self.key == other.key && self.scope_id == other.scope_id
    }
}

impl Eq for HeapCursor<'_> {}

impl PartialOrd for HeapCursor<'_> {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

impl Ord for HeapCursor<'_> {
    fn cmp(&self, other: &Self) -> Ordering {
        // Min-heap by key, breaking ties by highest scope_id (innermost transaction wins).
        other
            .key
            .cmp(self.key)
            .then_with(|| self.scope_id.cmp(&other.scope_id))
    }
}

struct MergedPrefixIter<'a> {
    prefix: &'a str,
    now_ms: u64,
    scopes: Vec<ScopeIter<'a>>,
    heap: BinaryHeap<HeapCursor<'a>>,
}

impl<'a> MergedPrefixIter<'a> {
    fn new(
        base: &'a BTreeMap<String, Entry>,
        layers: &'a [TransactionLayer],
        prefix: &'a str,
        now_ms: u64,
    ) -> Self {
        let mut scopes = Vec::with_capacity(1 + layers.len());
        scopes.push(ScopeIter::Base(
            base.range::<str, _>((Bound::Included(prefix), Bound::Unbounded)),
        ));

        for layer in layers {
            scopes.push(ScopeIter::Layer(
                layer
                    .changes
                    .range::<str, _>((Bound::Included(prefix), Bound::Unbounded)),
            ));
        }

        let mut merged = Self {
            prefix,
            now_ms,
            scopes,
            heap: BinaryHeap::with_capacity(1 + layers.len()),
        };

        for scope_id in 0..merged.scopes.len() {
            merged.advance_scope(scope_id);
        }

        merged
    }

    fn advance_scope(&mut self, scope_id: usize) {
        if let Some((key, entry)) = self.scopes[scope_id].next_with_prefix(self.prefix) {
            self.heap.push(HeapCursor {
                key,
                scope_id,
                entry,
            });
        }
    }
}

impl<'a> Iterator for MergedPrefixIter<'a> {
    type Item = &'a Entry;

    fn next(&mut self) -> Option<Self::Item> {
        while let Some(winning) = self.heap.pop() {
            let active_key = winning.key;
            let winning_entry = winning.entry;

            self.advance_scope(winning.scope_id);

            // Discard lower-precedence entries for the same key.
            while let Some(next_cursor) = self.heap.peek() {
                if next_cursor.key != active_key {
                    break;
                }

                let shadowed = self.heap.pop().expect("peeked heap cursor must exist");
                self.advance_scope(shadowed.scope_id);
            }

            if let Some(entry) = winning_entry {
                if !entry.is_expired(self.now_ms) {
                    return Some(entry);
                }
            }
        }

        None
    }
}

pub(crate) fn scan_merged_prefix(
    base: &BTreeMap<String, Entry>,
    layers: &[TransactionLayer],
    prefix: &str,
    now_ms: u64,
    limit: Option<usize>,
) -> Vec<Entry> {
    if limit == Some(0) {
        return Vec::new();
    }

    if layers.is_empty() {
        let matching = base
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
            .filter(|(_, entry)| !entry.is_expired(now_ms))
            .map(|(_, entry)| entry.clone());

        return match limit {
            Some(max_entries) => matching.take(max_entries).collect(),
            None => matching.collect(),
        };
    }

    let merged = MergedPrefixIter::new(base, layers, prefix, now_ms).cloned();
    match limit {
        Some(max_entries) => merged.take(max_entries).collect(),
        None => merged.collect(),
    }
}

pub(crate) fn count_merged_live(
    base: &BTreeMap<String, Entry>,
    layers: &[TransactionLayer],
    now_ms: u64,
) -> usize {
    if layers.is_empty() {
        return base
            .values()
            .filter(|entry| !entry.is_expired(now_ms))
            .count();
    }

    MergedPrefixIter::new(base, layers, "", now_ms).count()
}

pub(crate) fn has_any_merged_live(
    base: &BTreeMap<String, Entry>,
    layers: &[TransactionLayer],
    now_ms: u64,
) -> bool {
    if layers.is_empty() {
        return base.values().any(|entry| !entry.is_expired(now_ms));
    }

    MergedPrefixIter::new(base, layers, "", now_ms)
        .next()
        .is_some()
}
