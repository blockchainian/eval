use std::cmp::Ordering;
use std::collections::btree_map::Range;
use std::collections::{BTreeMap, BinaryHeap};
use std::ops::Bound;

use crate::entry::StoredEntry;

/// A pending mutation recorded inside a transaction layer.
#[derive(Debug, Clone)]
pub(crate) enum OverlayEntry {
    Put(StoredEntry),
    Deleted,
}

/// Key-ordered map of uncommitted changes for a single transaction level.
pub(crate) type TransactionLayer = BTreeMap<String, OverlayEntry>;

enum LayerRange<'a> {
    Base(Range<'a, String, StoredEntry>),
    Overlay(Range<'a, String, OverlayEntry>),
}

impl<'a> LayerRange<'a> {
    fn next_matching(&mut self, prefix: &str) -> Option<(&'a str, Option<&'a StoredEntry>)> {
        let (key, stored) = match self {
            Self::Base(iter) => {
                let (key, entry) = iter.next()?;
                (key.as_str(), Some(entry))
            }
            Self::Overlay(iter) => {
                let (key, overlay) = iter.next()?;
                let stored = match overlay {
                    OverlayEntry::Put(entry) => Some(entry),
                    OverlayEntry::Deleted => None,
                };
                (key.as_str(), stored)
            }
        };

        if !key.starts_with(prefix) {
            return None;
        }

        Some((key, stored))
    }
}

struct HeapCursor<'a> {
    key: &'a str,
    layer_index: usize,
    stored: Option<&'a StoredEntry>,
}

impl Eq for HeapCursor<'_> {}

impl PartialEq for HeapCursor<'_> {
    fn eq(&self, other: &Self) -> bool {
        self.key == other.key && self.layer_index == other.layer_index
    }
}

impl Ord for HeapCursor<'_> {
    fn cmp(&self, other: &Self) -> Ordering {
        // BinaryHeap is a max-heap: order smaller keys first, and for equal keys
        // order higher layer_index (innermost transaction) first.
        other
            .key
            .cmp(self.key)
            .then_with(|| self.layer_index.cmp(&other.layer_index))
    }
}

impl PartialOrd for HeapCursor<'_> {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

/// Lazily merges the base store and all active transaction layers in lexicographical key order,
/// yielding only live entries whose keys start with `prefix`.
pub(crate) struct MergedPrefixIter<'a> {
    prefix: &'a str,
    now_ms: u64,
    layers: Vec<LayerRange<'a>>,
    heap: BinaryHeap<HeapCursor<'a>>,
}

impl<'a> MergedPrefixIter<'a> {
    pub(crate) fn new(
        base: &'a BTreeMap<String, StoredEntry>,
        transactions: &'a [TransactionLayer],
        prefix: &'a str,
        now_ms: u64,
    ) -> Self {
        let bounds = (Bound::Included(prefix), Bound::Unbounded);
        let mut layers = Vec::with_capacity(transactions.len() + 1);
        layers.push(LayerRange::Base(base.range::<str, _>(bounds)));

        for tx_layer in transactions {
            layers.push(LayerRange::Overlay(tx_layer.range::<str, _>(bounds)));
        }

        let mut heap = BinaryHeap::with_capacity(layers.len());

        for (layer_index, layer) in layers.iter_mut().enumerate() {
            if let Some((key, stored)) = layer.next_matching(prefix) {
                heap.push(HeapCursor {
                    key,
                    layer_index,
                    stored,
                });
            }
        }

        Self {
            prefix,
            now_ms,
            layers,
            heap,
        }
    }

    fn advance_layer(&mut self, layer_index: usize) {
        if let Some((key, stored)) = self.layers[layer_index].next_matching(self.prefix) {
            self.heap.push(HeapCursor {
                key,
                layer_index,
                stored,
            });
        }
    }
}

impl<'a> Iterator for MergedPrefixIter<'a> {
    type Item = (&'a str, &'a StoredEntry);

    fn next(&mut self) -> Option<Self::Item> {
        while let Some(winner) = self.heap.pop() {
            self.advance_layer(winner.layer_index);

            // Discard shadowed entries for the same key from outer layers.
            while let Some(peeked) = self.heap.peek() {
                if peeked.key != winner.key {
                    break;
                }

                let shadowed = self.heap.pop().expect("peeked entry must exist");
                self.advance_layer(shadowed.layer_index);
            }

            if let Some(entry) = winner.stored {
                if !entry.is_expired(self.now_ms) {
                    return Some((winner.key, entry));
                }
            }
        }

        None
    }
}
