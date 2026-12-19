//! Integration tests for `p2_kv_store`, grouped by behavior.

mod basics;
mod clock_and_errors;
mod conditional;
mod scan;
mod transactions;
mod ttl;

use p2_kv_store::{Entry, KvStore, ManualClock};

pub const START_MS: u64 = 1_000;

/// A store driven by a manual clock starting at `START_MS`.
pub fn store() -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(START_MS))
}

pub fn value_of(store: &KvStore<ManualClock>, key: &str) -> Option<Vec<u8>> {
    store.get(key).unwrap().map(|entry| entry.value.clone())
}

pub fn keys(entries: &[&Entry]) -> Vec<String> {
    entries.iter().map(|entry| entry.key.clone()).collect()
}
