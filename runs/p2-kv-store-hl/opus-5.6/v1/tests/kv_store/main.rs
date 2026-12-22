mod clock;
mod conditional_deletes;
mod conditional_writes;
mod errors;
mod expiration;
mod prefix_scans;
mod reads_and_writes;
mod transactions;

use p2_kv_store::{Entry, KvStore, ManualClock};

const START_MS: u64 = 1_000;

fn create_store() -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(START_MS))
}

fn read_value(store: &KvStore<ManualClock>, key: &str) -> Option<Vec<u8>> {
    store.get(key).unwrap().map(|entry| entry.value)
}

fn read_version(store: &KvStore<ManualClock>, key: &str) -> Option<u64> {
    store.get(key).unwrap().map(|entry| entry.version)
}

fn collect_keys(entries: &[Entry]) -> Vec<&str> {
    entries.iter().map(|entry| entry.key.as_str()).collect()
}
