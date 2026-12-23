use p2_kv_store::WriteMetadata;

use crate::support::{entry, put_with_ttl, store_at};

#[test]
fn expiration_is_the_write_time_plus_the_ttl() {
    let mut store = store_at(1_000);

    let metadata = put_with_ttl(&mut store, "key", "value", 500);

    assert_eq!(
        metadata,
        WriteMetadata {
            version: 1,
            expires_at_ms: Some(1_500),
        }
    );
}

#[test]
fn entry_is_live_one_millisecond_before_expiration() {
    let mut store = store_at(1_000);
    put_with_ttl(&mut store, "key", "value", 500);

    store.clock().set_ms(1_499);

    assert_eq!(
        store.get("key"),
        Ok(Some(entry("key", "value", 1, Some(1_500))))
    );
    assert_eq!(store.len(), 1);
}

#[test]
fn entry_is_absent_at_the_exact_expiration_time() {
    let mut store = store_at(1_000);
    put_with_ttl(&mut store, "key", "value", 500);

    store.clock().set_ms(1_500);

    assert_eq!(store.get("key"), Ok(None));
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
}

#[test]
fn zero_ttl_expires_immediately() {
    let mut store = store_at(1_000);

    let metadata = put_with_ttl(&mut store, "key", "value", 0);

    assert_eq!(metadata.expires_at_ms, Some(1_000));
    assert_eq!(store.get("key"), Ok(None));
}

#[test]
fn entry_without_ttl_never_expires() {
    let mut store = store_at(0);
    store.put("key", "value").unwrap();

    store.clock().set_ms(u64::MAX);

    assert_eq!(store.get("key"), Ok(Some(entry("key", "value", 1, None))));
}

#[test]
fn expiration_saturates_when_the_ttl_overflows() {
    let mut store = store_at(u64::MAX - 10);

    let metadata = put_with_ttl(&mut store, "key", "value", 100);

    assert_eq!(metadata.expires_at_ms, Some(u64::MAX));
    assert!(store.get("key").unwrap().is_some());
}

#[test]
fn overwriting_without_ttl_clears_the_old_ttl() {
    let mut store = store_at(0);
    put_with_ttl(&mut store, "key", "temporary", 100);

    let metadata = store.put("key", "permanent").unwrap();
    store.clock().advance_ms(100);

    assert_eq!(metadata.expires_at_ms, None);
    assert_eq!(
        store.get("key"),
        Ok(Some(entry("key", "permanent", 2, None)))
    );
}

#[test]
fn overwriting_with_ttl_restarts_the_ttl_from_the_current_time() {
    let mut store = store_at(0);
    put_with_ttl(&mut store, "key", "first", 100);
    store.clock().advance_ms(60);

    put_with_ttl(&mut store, "key", "second", 100);
    store.clock().advance_ms(60);

    assert_eq!(
        store.get("key"),
        Ok(Some(entry("key", "second", 2, Some(160))))
    );
}

#[test]
fn recreating_an_expired_key_restarts_at_version_one() {
    let mut store = store_at(0);
    store.put("key", "first").unwrap();
    put_with_ttl(&mut store, "key", "second", 100);
    store.clock().advance_ms(100);

    let metadata = store.put("key", "recreated").unwrap();

    assert_eq!(metadata.version, 1);
}

#[test]
fn deleting_an_expired_key_returns_false() {
    let mut store = store_at(0);
    put_with_ttl(&mut store, "key", "value", 100);
    store.clock().advance_ms(100);

    assert_eq!(store.delete("key"), Ok(false));
}
