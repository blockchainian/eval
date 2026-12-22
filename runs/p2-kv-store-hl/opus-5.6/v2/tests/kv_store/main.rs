mod basic_operations;
mod clock;
mod conditional_deletes;
mod conditional_writes;
mod errors;
mod expiration;
mod prefix_scans;
mod transactions;

use p2_kv_store::{KvStore, ManualClock, WriteOptions};

const START_MILLIS: u64 = 1_000;

fn new_store() -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(START_MILLIS))
}

fn set_with_ttl(store: &mut KvStore<ManualClock>, key: &str, value: &str, ttl_millis: u64) {
    let options = WriteOptions::new().with_ttl_millis(ttl_millis);
    store.set_with_options(key, value, &options).unwrap();
}

fn read_value(store: &KvStore<ManualClock>, key: &str) -> Option<String> {
    let entry = store.get(key).unwrap()?;
    Some(String::from_utf8(entry.value).unwrap())
}

fn read_version(store: &KvStore<ManualClock>, key: &str) -> Option<u64> {
    store.get(key).unwrap().map(|entry| entry.version)
}

fn scan_keys(store: &KvStore<ManualClock>, prefix: &str, limit: Option<usize>) -> Vec<String> {
    let entries = store.scan_prefix(prefix, limit);
    entries.into_iter().map(|entry| entry.key).collect()
}
