use std::collections::BTreeMap;
use std::ops::Bound;

use crate::entry::Entry;

#[derive(Debug, Clone)]
pub(crate) enum TxEntry {
    Put(Entry),
    Delete,
}

#[derive(Debug, Default)]
pub(crate) struct TransactionStack {
    layers: Vec<BTreeMap<String, TxEntry>>,
}

impl TransactionStack {
    pub(crate) fn depth(&self) -> usize {
        self.layers.len()
    }

    pub(crate) fn begin(&mut self) {
        self.layers.push(BTreeMap::new());
    }

    pub(crate) fn commit(&mut self, base: &mut BTreeMap<String, Entry>) -> bool {
        let Some(layer) = self.layers.pop() else {
            return false;
        };

        if let Some(parent) = self.layers.last_mut() {
            parent.extend(layer);
        } else {
            for (key, tx_entry) in layer {
                match tx_entry {
                    TxEntry::Put(entry) => {
                        base.insert(key, entry);
                    }
                    TxEntry::Delete => {
                        base.remove(&key);
                    }
                }
            }
        }

        true
    }

    pub(crate) fn rollback(&mut self) -> bool {
        self.layers.pop().is_some()
    }

    pub(crate) fn resolve<'a>(
        &'a self,
        key: &str,
        base: &'a BTreeMap<String, Entry>,
    ) -> Option<&'a Entry> {
        for layer in self.layers.iter().rev() {
            if let Some(tx_entry) = layer.get(key) {
                return match tx_entry {
                    TxEntry::Put(entry) => Some(entry),
                    TxEntry::Delete => None,
                };
            }
        }

        base.get(key)
    }

    pub(crate) fn record_put(
        &mut self,
        key: String,
        entry: Entry,
        base: &mut BTreeMap<String, Entry>,
    ) {
        if let Some(layer) = self.layers.last_mut() {
            layer.insert(key, TxEntry::Put(entry));
        } else {
            base.insert(key, entry);
        }
    }

    pub(crate) fn record_delete(&mut self, key: &str, base: &mut BTreeMap<String, Entry>) {
        if self.layers.is_empty() {
            base.remove(key);
            return;
        }

        let shadows_outer = self.has_outer_entry(key, base);

        if let Some(layer) = self.layers.last_mut() {
            if shadows_outer {
                layer.insert(key.to_string(), TxEntry::Delete);
            } else {
                layer.remove(key);
            }
        }
    }

    pub(crate) fn purge_expired(
        &mut self,
        now_ms: u64,
        base: &mut BTreeMap<String, Entry>,
    ) -> usize {
        if self.layers.is_empty() {
            let before = base.len();
            base.retain(|_, entry| !entry.is_expired_at(now_ms));

            return before - base.len();
        }

        let expired_keys: Vec<String> = self
            .layers
            .last()
            .map(|layer| {
                layer
                    .iter()
                    .filter_map(|(key, tx_entry)| match tx_entry {
                        TxEntry::Put(entry) if entry.is_expired_at(now_ms) => Some(key.clone()),
                        _ => None,
                    })
                    .collect()
            })
            .unwrap_or_default();

        let removed = expired_keys.len();

        for key in expired_keys {
            let shadows_outer = self.has_outer_entry(&key, base);

            if let Some(layer) = self.layers.last_mut() {
                if shadows_outer {
                    layer.insert(key, TxEntry::Delete);
                } else {
                    layer.remove(&key);
                }
            }
        }

        removed
    }

    pub(crate) fn collect_prefix<'a>(
        &'a self,
        prefix: &str,
        now_ms: u64,
        limit: Option<usize>,
        base: &'a BTreeMap<String, Entry>,
    ) -> Vec<Entry> {
        if limit == Some(0) {
            return Vec::new();
        }

        let max_items = limit.unwrap_or(usize::MAX);

        if self.layers.is_empty() {
            return base
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
                .take_while(|(key, _)| key.starts_with(prefix))
                .filter(|(_, entry)| !entry.is_expired_at(now_ms))
                .take(max_items)
                .map(|(_, entry)| entry.clone())
                .collect();
        }

        let mut merged: BTreeMap<&'a str, Option<&'a Entry>> = BTreeMap::new();

        for (key, entry) in base
            .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
            .take_while(|(key, _)| key.starts_with(prefix))
        {
            merged.insert(key.as_str(), Some(entry));
        }

        for layer in &self.layers {
            for (key, tx_entry) in layer
                .range::<str, _>((Bound::Included(prefix), Bound::Unbounded))
                .take_while(|(key, _)| key.starts_with(prefix))
            {
                let value = match tx_entry {
                    TxEntry::Put(entry) => Some(entry),
                    TxEntry::Delete => None,
                };
                merged.insert(key.as_str(), value);
            }
        }

        merged
            .into_values()
            .flatten()
            .filter(|entry| !entry.is_expired_at(now_ms))
            .take(max_items)
            .cloned()
            .collect()
    }

    pub(crate) fn count_live(&self, now_ms: u64, base: &BTreeMap<String, Entry>) -> usize {
        if self.layers.is_empty() {
            return base
                .values()
                .filter(|entry| !entry.is_expired_at(now_ms))
                .count();
        }

        let mut merged: BTreeMap<&str, Option<&Entry>> = base
            .iter()
            .map(|(key, entry)| (key.as_str(), Some(entry)))
            .collect();

        for layer in &self.layers {
            for (key, tx_entry) in layer {
                let value = match tx_entry {
                    TxEntry::Put(entry) => Some(entry),
                    TxEntry::Delete => None,
                };
                merged.insert(key.as_str(), value);
            }
        }

        merged
            .into_values()
            .flatten()
            .filter(|entry| !entry.is_expired_at(now_ms))
            .count()
    }

    pub(crate) fn has_any_live(&self, now_ms: u64, base: &BTreeMap<String, Entry>) -> bool {
        if self.layers.is_empty() {
            return base.values().any(|entry| !entry.is_expired_at(now_ms));
        }

        for layer in self.layers.iter().rev() {
            for (key, tx_entry) in layer {
                if matches!(tx_entry, TxEntry::Put(entry) if !entry.is_expired_at(now_ms))
                    && matches!(self.resolve(key, base), Some(resolved) if !resolved.is_expired_at(now_ms))
                {
                    return true;
                }
            }
        }

        for (key, entry) in base {
            if entry.is_expired_at(now_ms) {
                continue;
            }

            let shadowed = self.layers.iter().any(|layer| layer.contains_key(key));
            if !shadowed {
                return true;
            }
        }

        false
    }

    fn has_outer_entry(&self, key: &str, base: &BTreeMap<String, Entry>) -> bool {
        let outer_layers = &self.layers[..self.layers.len().saturating_sub(1)];

        for layer in outer_layers.iter().rev() {
            if let Some(tx_entry) = layer.get(key) {
                return matches!(tx_entry, TxEntry::Put(_));
            }
        }

        base.contains_key(key)
    }
}
