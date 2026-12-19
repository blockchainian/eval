use std::cmp::Ordering;
use std::collections::BTreeMap;
use std::iter;
use std::ops::Bound::{Included, Unbounded};

use crate::{StoreError, WriteMetadata};

pub(crate) struct Record {
    pub(crate) value: Vec<u8>,
    pub(crate) metadata: WriteMetadata,
}

impl Record {
    pub(crate) fn is_live(&self, now: u64) -> bool {
        match self.metadata.expires_at {
            Some(expiration) => now < expiration,
            None => true,
        }
    }
}

#[derive(Default)]
pub(crate) struct Scopes {
    base: BTreeMap<String, Record>,
    // A None records a deletion and hides the same key in all enclosing scopes.
    transactions: Vec<BTreeMap<String, Option<Record>>>,
}

impl Scopes {
    pub(crate) fn get(&self, key: &str) -> Option<&Record> {
        match self
            .transactions
            .iter()
            .rev()
            .find_map(|scope| scope.get(key))
        {
            Some(change) => change.as_ref(),
            None => self.base.get(key),
        }
    }

    pub(crate) fn change(&mut self, key: &str, record: Option<Record>) {
        if let Some(scope) = self.transactions.last_mut() {
            scope.insert(key.to_owned(), record);
        } else if let Some(record) = record {
            self.base.insert(key.to_owned(), record);
        } else {
            self.base.remove(key);
        }
    }

    pub(crate) fn visible<'a>(
        &'a self,
        prefix: &'a str,
    ) -> impl Iterator<Item = (&'a str, &'a Record)> {
        let bounds = (Included(prefix), Unbounded);
        let mut base = self
            .base
            .range::<str, _>(bounds)
            .take_while(move |(key, _)| key.starts_with(prefix))
            .map(|(key, record)| (key.as_str(), Some(record)))
            .peekable();

        let mut changes = BTreeMap::new();
        for scope in &self.transactions {
            changes.extend(
                scope
                    .range::<str, _>(bounds)
                    .take_while(|(key, _)| key.starts_with(prefix))
                    .map(|(key, change)| (key.as_str(), change.as_ref())),
            );
        }

        // Merge in key order, keeping the transaction's change on a tie.
        let mut changes = changes.into_iter().peekable();
        iter::from_fn(move || match (base.peek(), changes.peek()) {
            (_, None) => base.next(),
            (None, _) => changes.next(),
            (Some((base_key, _)), Some((changed_key, _))) => match base_key.cmp(changed_key) {
                Ordering::Less => base.next(),
                Ordering::Greater => changes.next(),
                Ordering::Equal => {
                    base.next();
                    changes.next()
                }
            },
        })
        .filter_map(|(key, record)| record.map(|record| (key, record)))
    }

    pub(crate) fn cleanup(&mut self, now: u64) -> usize {
        if let Some(scope) = self.transactions.last_mut() {
            let mut removed = 0;
            for change in scope.values_mut() {
                if matches!(change, Some(record) if !record.is_live(now)) {
                    *change = None;
                    removed += 1;
                }
            }
            return removed;
        }

        let before = self.base.len();
        self.base.retain(|_, record| record.is_live(now));
        before - self.base.len()
    }

    pub(crate) fn begin(&mut self) {
        self.transactions.push(BTreeMap::new());
    }

    pub(crate) fn depth(&self) -> usize {
        self.transactions.len()
    }

    pub(crate) fn commit(&mut self) -> Result<(), StoreError> {
        let changes = self
            .transactions
            .pop()
            .ok_or(StoreError::NoActiveTransaction)?;

        if let Some(parent) = self.transactions.last_mut() {
            parent.extend(changes);
        } else {
            for (key, record) in changes {
                if let Some(record) = record {
                    self.base.insert(key, record);
                } else {
                    self.base.remove(&key);
                }
            }
        }

        Ok(())
    }

    pub(crate) fn rollback(&mut self) -> Result<(), StoreError> {
        self.transactions
            .pop()
            .map(drop)
            .ok_or(StoreError::NoActiveTransaction)
    }
}
