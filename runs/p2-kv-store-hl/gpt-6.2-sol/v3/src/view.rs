use std::collections::BTreeMap;

use crate::{Entry, Error};

#[derive(Debug)]
enum Change {
    Put(Entry),
    Delete,
}

#[derive(Debug, Default)]
pub(crate) struct View {
    entries: BTreeMap<String, Entry>,
    transactions: Vec<BTreeMap<String, Change>>,
}

impl View {
    pub(crate) fn get(&self, key: &str, now_ms: u64) -> Option<&Entry> {
        for transaction in self.transactions.iter().rev() {
            match transaction.get(key) {
                Some(Change::Put(entry)) => return live(Some(entry), now_ms),
                Some(Change::Delete) => return None,
                None => {}
            }
        }

        live(self.entries.get(key), now_ms)
    }

    pub(crate) fn put(&mut self, entry: Entry) {
        let key = entry.key.clone();
        if let Some(transaction) = self.transactions.last_mut() {
            transaction.insert(key, Change::Put(entry));
        } else {
            self.entries.insert(key, entry);
        }
    }

    pub(crate) fn delete(&mut self, key: &str) {
        if let Some(transaction) = self.transactions.last_mut() {
            transaction.insert(key.to_owned(), Change::Delete);
        } else {
            self.entries.remove(key);
        }
    }

    pub(crate) fn scan(&self, prefix: &str, now_ms: u64) -> impl Iterator<Item = &Entry> {
        let mut visible = BTreeMap::new();
        for (key, entry) in matching(&self.entries, prefix) {
            if !entry.is_expired(now_ms) {
                visible.insert(key.as_str(), entry);
            }
        }

        for transaction in &self.transactions {
            for (key, change) in matching(transaction, prefix) {
                match change {
                    Change::Put(entry) if !entry.is_expired(now_ms) => {
                        visible.insert(key.as_str(), entry);
                    }
                    Change::Put(_) | Change::Delete => {
                        visible.remove(key.as_str());
                    }
                }
            }
        }

        visible.into_values()
    }

    pub(crate) fn cleanup(&mut self, now_ms: u64) -> usize {
        if let Some(transaction) = self.transactions.last_mut() {
            let mut removed = 0;
            for change in transaction.values_mut() {
                if matches!(change, Change::Put(entry) if entry.is_expired(now_ms)) {
                    // Keep the key shadowed after discarding the expired value.
                    *change = Change::Delete;
                    removed += 1;
                }
            }

            return removed;
        }

        let before = self.entries.len();
        self.entries.retain(|_, entry| !entry.is_expired(now_ms));
        before - self.entries.len()
    }

    pub(crate) fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub(crate) fn depth(&self) -> usize {
        self.transactions.len()
    }

    pub(crate) fn commit(&mut self) -> Result<(), Error> {
        let changes = self.transactions.pop().ok_or(Error::NoActiveTransaction)?;
        if let Some(parent) = self.transactions.last_mut() {
            parent.extend(changes);
        } else {
            for (key, change) in changes {
                match change {
                    Change::Put(entry) => {
                        self.entries.insert(key, entry);
                    }
                    Change::Delete => {
                        self.entries.remove(&key);
                    }
                }
            }
        }

        Ok(())
    }

    pub(crate) fn rollback(&mut self) -> Result<(), Error> {
        self.transactions
            .pop()
            .map(|_| ())
            .ok_or(Error::NoActiveTransaction)
    }
}

fn live(entry: Option<&Entry>, now_ms: u64) -> Option<&Entry> {
    entry.filter(|entry| !entry.is_expired(now_ms))
}

fn matching<'entries: 'prefix, 'prefix, V>(
    entries: &'entries BTreeMap<String, V>,
    prefix: &'prefix str,
) -> impl Iterator<Item = (&'entries String, &'entries V)> + 'prefix {
    use std::ops::Bound::{Included, Unbounded};

    entries
        .range::<str, _>((Included(prefix), Unbounded))
        .take_while(move |(key, _)| key.starts_with(prefix))
}
