mod basic_operations;
mod clock_and_errors;
mod conditional_deletes;
mod conditional_writes;
mod expiration;
mod prefix_scans;
mod transactions;

use p2_kv_store::{KvStore, ManualClock};

const START_MILLIS: u64 = 1_000;

fn new_manual_store() -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(START_MILLIS))
}

fn read_value<'a>(store: &'a KvStore<ManualClock>, key: &str) -> Option<&'a [u8]> {
    store.get(key).unwrap().map(|entry| entry.value())
}

fn read_version(store: &KvStore<ManualClock>, key: &str) -> Option<u64> {
    store.get(key).unwrap().map(|entry| entry.version())
}

fn scan_keys<'a>(
    store: &'a KvStore<ManualClock>,
    prefix: &str,
    limit: Option<usize>,
) -> Vec<&'a str> {
    store
        .scan_prefix(prefix, limit)
        .into_iter()
        .map(|entry| entry.key())
        .collect()
}
