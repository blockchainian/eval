use crate::{Clock, Entry, Error, Metadata, SystemClock, WriteOptions};
use std::collections::BTreeMap;
use std::ops::Bound::{Included, Unbounded};

// None masks the key in all enclosing scopes.
type Changes = BTreeMap<String, Option<Entry>>;

#[derive(Default)]
pub struct Store<C = SystemClock> {
    clock: C,
    base: BTreeMap<String, Entry>,
    transactions: Vec<Changes>,
}

impl Store<SystemClock> {
    pub fn new() -> Self {
        Self::with_clock(SystemClock)
    }
}

impl<C: Clock> Store<C> {
    pub fn with_clock(clock: C) -> Self {
        Self {
            clock,
            base: BTreeMap::new(),
            transactions: Vec::new(),
        }
    }

    pub fn clock(&self) -> &C {
        &self.clock
    }

    fn lookup(&self, key: &str, now: u64) -> Result<Option<&Entry>, Error> {
        if key.is_empty() {
            return Err(Error::EmptyKey);
        }

        let visible = self
            .transactions
            .iter()
            .rev()
            .find_map(|changes| changes.get(key))
            .map_or_else(|| self.base.get(key), Option::as_ref);
        Ok(visible.filter(|entry| entry.is_live(now)))
    }

    pub fn get(&self, key: &str) -> Result<Option<Entry>, Error> {
        Ok(self.lookup(key, self.clock.now_ms())?.cloned())
    }

    fn apply(&mut self, key: String, change: Option<Entry>) {
        if let Some(changes) = self.transactions.last_mut() {
            changes.insert(key, change);
        } else if let Some(entry) = change {
            self.base.insert(key, entry);
        } else {
            self.base.remove(&key);
        }
    }

    pub fn put(&mut self, key: &str, value: impl AsRef<[u8]>) -> Result<Metadata, Error> {
        self.put_with_options(key, value, WriteOptions::default())
    }

    pub fn put_with_options(
        &mut self,
        key: &str,
        value: impl AsRef<[u8]>,
        options: WriteOptions,
    ) -> Result<Metadata, Error> {
        let now = self.clock.now_ms();
        let actual = self.lookup(key, now)?.map(|entry| entry.version);
        options.check(key, actual)?;

        let version = actual.unwrap_or(0) + 1;
        let expires_at_ms = options.ttl_ms.map(|ttl| now.saturating_add(ttl));
        let entry = Entry {
            key: key.into(),
            value: value.as_ref().to_vec(),
            version,
            expires_at_ms,
        };
        self.apply(key.into(), Some(entry));
        Ok(Metadata {
            version,
            expires_at_ms,
        })
    }

    pub fn delete(&mut self, key: &str) -> Result<bool, Error> {
        self.remove(key, None)
    }

    pub fn delete_if_version(&mut self, key: &str, expected: u64) -> Result<bool, Error> {
        self.remove(key, Some(expected))
    }

    fn remove(&mut self, key: &str, expected_version: Option<u64>) -> Result<bool, Error> {
        let actual = self
            .lookup(key, self.clock.now_ms())?
            .map(|entry| entry.version);
        WriteOptions {
            expected_version,
            ..Default::default()
        }
        .check(key, actual)?;
        if actual.is_none() {
            return Ok(false);
        }

        self.apply(key.into(), None);
        Ok(true)
    }

    fn live_entries<'a>(&'a self, prefix: &'a str) -> impl Iterator<Item = &'a Entry> {
        let now = self.clock.now_ms();
        let bounds = (Included(prefix), Unbounded);
        let mut changes = BTreeMap::new();
        for scope in &self.transactions {
            changes.extend(
                scope
                    .range::<str, _>(bounds)
                    .take_while(|(key, _)| key.starts_with(prefix)),
            );
        }

        let mut base = self
            .base
            .range::<str, _>(bounds)
            .take_while(move |(key, _)| key.starts_with(prefix))
            .peekable();
        let mut changes = changes.into_iter().peekable();

        // Merge ordered streams before filtering expiry so an expired override still wins.
        std::iter::from_fn(move || loop {
            let visible = match (base.peek(), changes.peek()) {
                (None, None) => return None,
                (Some((a, _)), Some((b, _))) if a == b => {
                    base.next();
                    changes.next()?.1.as_ref()
                }
                (Some((a, _)), Some((b, _))) if a > b => changes.next()?.1.as_ref(),
                (None, Some(_)) => changes.next()?.1.as_ref(),
                _ => Some(base.next()?.1),
            };
            if let Some(entry) = visible.filter(|entry| entry.is_live(now)) {
                return Some(entry);
            }
        })
    }

    pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry> {
        self.live_entries(prefix)
            .take(limit.unwrap_or(usize::MAX))
            .cloned()
            .collect()
    }

    pub fn len(&self) -> usize {
        self.live_entries("").count()
    }

    pub fn is_empty(&self) -> bool {
        self.live_entries("").next().is_none()
    }

    /// Purge only the innermost scope, preserving any shadowing until rollback.
    pub fn purge_expired(&mut self) -> usize {
        let now = self.clock.now_ms();
        if let Some(changes) = self.transactions.last_mut() {
            let mut removed = 0;
            for change in changes.values_mut() {
                if change.as_ref().is_some_and(|entry| !entry.is_live(now)) {
                    *change = None;
                    removed += 1;
                }
            }
            return removed;
        }

        let before = self.base.len();
        self.base.retain(|_, entry| entry.is_live(now));
        before - self.base.len()
    }

    pub fn begin(&mut self) {
        self.transactions.push(Changes::new());
    }

    pub fn transaction_depth(&self) -> usize {
        self.transactions.len()
    }

    pub fn commit(&mut self) -> Result<(), Error> {
        let changes = self.transactions.pop().ok_or(Error::NoActiveTransaction)?;
        for (key, change) in changes {
            self.apply(key, change);
        }
        Ok(())
    }

    pub fn rollback(&mut self) -> Result<(), Error> {
        self.transactions.pop().ok_or(Error::NoActiveTransaction)?;
        Ok(())
    }
}
