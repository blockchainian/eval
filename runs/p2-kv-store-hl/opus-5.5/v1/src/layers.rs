use std::collections::BTreeMap;
use std::ops::Bound;

use crate::entry::Entry;

/// Committed entries plus a stack of transaction overlays.
///
/// Each overlay maps a key to `Some(entry)` for a write or `None` for a delete
/// tombstone. Lookups resolve from the innermost overlay outward to the base.
/// Layers know nothing about time; callers decide what counts as expired.
#[derive(Debug, Default)]
pub(crate) struct Layers {
    base: BTreeMap<String, Entry>,
    overlays: Vec<BTreeMap<String, Option<Entry>>>,
}

impl Layers {
    /// Returns the entry currently recorded for `key`, ignoring tombstoned keys.
    pub(crate) fn find(&self, key: &str) -> Option<&Entry> {
        for overlay in self.overlays.iter().rev() {
            if let Some(record) = overlay.get(key) {
                return record.as_ref();
            }
        }

        self.base.get(key)
    }

    /// Returns recorded entries whose keys start with `prefix`, ordered by key.
    pub(crate) fn find_by_prefix(&self, prefix: &str) -> Vec<&Entry> {
        let mut merged: BTreeMap<&str, Option<&Entry>> = range_prefix(&self.base, prefix)
            .map(|(key, entry)| (key.as_str(), Some(entry)))
            .collect();

        for overlay in &self.overlays {
            for (key, record) in range_prefix(overlay, prefix) {
                merged.insert(key.as_str(), record.as_ref());
            }
        }

        merged.into_values().flatten().collect()
    }

    /// Records `entry` in the current scope.
    pub(crate) fn put(&mut self, entry: Entry) {
        match self.overlays.last_mut() {
            Some(overlay) => {
                overlay.insert(entry.key.clone(), Some(entry));
            }
            None => {
                self.base.insert(entry.key.clone(), entry);
            }
        }
    }

    /// Removes `key` in the current scope, shadowing outer scopes inside a transaction.
    pub(crate) fn remove(&mut self, key: &str) {
        match self.overlays.last_mut() {
            Some(overlay) => {
                overlay.insert(key.to_owned(), None);
            }
            None => {
                self.base.remove(key);
            }
        }
    }

    /// Removes entries matching `is_stale` from the current scope only and returns
    /// how many were removed. Inside a transaction they become tombstones so that
    /// entries they shadow stay hidden.
    pub(crate) fn remove_where(&mut self, is_stale: impl Fn(&Entry) -> bool) -> usize {
        match self.overlays.last_mut() {
            Some(overlay) => {
                let mut removed = 0;
                for record in overlay.values_mut() {
                    if record.as_ref().is_some_and(&is_stale) {
                        *record = None;
                        removed += 1;
                    }
                }
                removed
            }
            None => {
                let before = self.base.len();
                self.base.retain(|_, entry| !is_stale(entry));
                before - self.base.len()
            }
        }
    }

    pub(crate) fn begin(&mut self) {
        self.overlays.push(BTreeMap::new());
    }

    /// Merges the innermost overlay into its parent scope. Returns `false` when
    /// no transaction is active.
    pub(crate) fn commit(&mut self) -> bool {
        let Some(overlay) = self.overlays.pop() else {
            return false;
        };

        match self.overlays.last_mut() {
            Some(parent) => parent.extend(overlay),
            None => {
                for (key, record) in overlay {
                    match record {
                        Some(entry) => {
                            self.base.insert(key, entry);
                        }
                        None => {
                            self.base.remove(&key);
                        }
                    }
                }
            }
        }

        true
    }

    /// Discards the innermost overlay. Returns `false` when no transaction is active.
    pub(crate) fn rollback(&mut self) -> bool {
        self.overlays.pop().is_some()
    }

    pub(crate) fn depth(&self) -> usize {
        self.overlays.len()
    }
}

fn range_prefix<'a, 'p, V>(
    map: &'a BTreeMap<String, V>,
    prefix: &'p str,
) -> impl Iterator<Item = (&'a String, &'a V)> + use<'a, 'p, V> {
    map.range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
        .take_while(move |(key, _)| key.starts_with(prefix))
}
