use p2_kv_store::{EntryMeta, WriteOptions};

use crate::{keys, store, value_of, START_MS};

fn ttl(ms: u64) -> WriteOptions {
    WriteOptions {
        ttl_ms: Some(ms),
        ..WriteOptions::default()
    }
}

#[test]
fn ttl_sets_expiration_from_current_time() {
    let mut store = store();

    let meta = store.put_with("k", b"v".to_vec(), ttl(100)).unwrap();

    assert_eq!(meta, EntryMeta { version: 1, expires_at: Some(START_MS + 100) });
    assert_eq!(store.get("k").unwrap().unwrap().expires_at, Some(START_MS + 100));
}

#[test]
fn entry_is_live_before_expiry_and_gone_at_exact_boundary() {
    let mut store = store();
    store.put_with("k", b"v".to_vec(), ttl(100)).unwrap();

    store.clock().advance(99);
    assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
    assert_eq!(store.len(), 1);

    store.clock().advance(1);
    assert_eq!(store.get("k"), Ok(None));
    assert_eq!((store.len(), store.is_empty()), (0, true));
    assert!(store.scan_prefix("", None).is_empty());
}

#[test]
fn zero_ttl_expires_immediately() {
    let mut store = store();

    let meta = store.put_with("k", b"v".to_vec(), ttl(0)).unwrap();

    assert_eq!(meta.expires_at, Some(START_MS));
    assert_eq!(store.get("k"), Ok(None));
    assert!(store.is_empty());
}

#[test]
fn ttl_addition_saturates() {
    let mut store = store();

    let meta = store.put_with("k", b"v".to_vec(), ttl(u64::MAX)).unwrap();

    assert_eq!(meta.expires_at, Some(u64::MAX));
}

#[test]
fn write_without_ttl_never_expires() {
    let mut store = store();
    store.put("k", b"v".to_vec()).unwrap();

    store.clock().set(u64::MAX);

    assert!(store.get("k").unwrap().is_some());
}

#[test]
fn overwrite_without_ttl_clears_previous_expiration() {
    let mut store = store();
    store.put_with("k", b"v1".to_vec(), ttl(10)).unwrap();

    let meta = store.put("k", b"v2".to_vec()).unwrap();
    store.clock().advance(50);

    assert_eq!(meta, EntryMeta { version: 2, expires_at: None });
    assert_eq!(value_of(&store, "k"), Some(b"v2".to_vec()));
}

#[test]
fn recreating_expired_key_restarts_at_version_one() {
    let mut store = store();
    store.put_with("k", b"v1".to_vec(), ttl(10)).unwrap();
    store.put_with("k", b"v2".to_vec(), ttl(10)).unwrap();
    store.clock().advance(10);

    assert_eq!(store.put("k", b"v3".to_vec()).unwrap().version, 1);
}

#[test]
fn delete_of_expired_key_reports_absent() {
    let mut store = store();
    store.put_with("k", b"v".to_vec(), ttl(10)).unwrap();
    store.clock().advance(10);

    assert_eq!(store.delete("k"), Ok(false));
}

#[test]
fn purge_expired_removes_only_expired_entries() {
    let mut store = store();
    store.put_with("short", b"v".to_vec(), ttl(10)).unwrap();
    store.put_with("zero", b"v".to_vec(), ttl(0)).unwrap();
    store.put_with("long", b"v".to_vec(), ttl(1_000)).unwrap();
    store.put("forever", b"v".to_vec()).unwrap();
    store.clock().advance(10);

    assert_eq!(store.purge_expired(), 2);
    assert_eq!(store.purge_expired(), 0);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["forever", "long"]);
}

#[test]
fn purge_expired_in_transaction_touches_only_innermost_scope() {
    let mut store = store();
    store.put_with("outer", b"v".to_vec(), ttl(10)).unwrap();
    store.begin();
    store.put_with("inner", b"v".to_vec(), ttl(10)).unwrap();
    store.clock().advance(10);

    assert_eq!(store.purge_expired(), 1);

    store.rollback().unwrap();
    assert_eq!(store.purge_expired(), 1);
}

#[test]
fn purge_expired_in_transaction_keeps_outer_entries_shadowed() {
    let mut store = store();
    store.put("k", b"outer".to_vec()).unwrap();
    store.begin();
    store.put_with("k", b"inner".to_vec(), ttl(10)).unwrap();
    store.clock().advance(10);

    assert_eq!(store.purge_expired(), 1);
    assert_eq!(store.get("k"), Ok(None));
    assert!(store.is_empty());

    store.commit().unwrap();
    assert_eq!(store.get("k"), Ok(None));
}

#[test]
fn purge_expired_restores_nothing_after_time_moves_back() {
    let mut store = store();
    store.put_with("k", b"outer".to_vec(), ttl(100)).unwrap();
    store.begin();
    store.put_with("k", b"inner".to_vec(), ttl(10)).unwrap();
    store.clock().advance(10);
    store.purge_expired();

    store.clock().set(START_MS);

    assert_eq!(store.get("k"), Ok(None));
}
