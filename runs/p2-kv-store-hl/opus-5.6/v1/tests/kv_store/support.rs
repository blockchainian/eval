use p2_kv_store::{Entry, KvStore, ManualClock, WriteMetadata, WriteOptions};

/// Creates an empty store whose manual clock starts at `start_ms`.
pub fn store_at(start_ms: u64) -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(start_ms))
}

pub fn put_with_ttl(
    store: &mut KvStore<ManualClock>,
    key: &str,
    value: &str,
    ttl_ms: u64,
) -> WriteMetadata {
    store
        .put_with_options(key, value, WriteOptions::new().ttl_ms(ttl_ms))
        .unwrap()
}

/// Builds the entry a read is expected to return.
pub fn entry(key: &str, value: &str, version: u64, expires_at_ms: Option<u64>) -> Entry {
    Entry {
        key: key.to_owned(),
        value: value.as_bytes().to_vec(),
        version,
        expires_at_ms,
    }
}

pub fn all_entries(store: &KvStore<ManualClock>) -> Vec<Entry> {
    store.scan_prefix("", None)
}

pub fn scan_keys(store: &KvStore<ManualClock>, prefix: &str, limit: Option<usize>) -> Vec<String> {
    store
        .scan_prefix(prefix, limit)
        .into_iter()
        .map(|entry| entry.key)
        .collect()
}
