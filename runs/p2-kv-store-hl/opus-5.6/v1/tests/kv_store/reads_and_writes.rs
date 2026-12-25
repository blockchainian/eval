use p2_kv_store::WriteMetadata;

use crate::support::{entry, store_at};

#[test]
fn new_store_is_empty() {
    let store = store_at(0);

    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
}

#[test]
fn reading_a_missing_key_succeeds_with_no_entry() {
    let store = store_at(0);

    assert_eq!(store.get("missing"), Ok(None));
}

#[test]
fn creating_a_key_returns_version_one_without_expiration() {
    let mut store = store_at(0);

    let metadata = store.put("key", "value");

    assert_eq!(
        metadata,
        Ok(WriteMetadata {
            version: 1,
            expires_at_ms: None,
        })
    );
    assert_eq!(store.get("key"), Ok(Some(entry("key", "value", 1, None))));
}

#[test]
fn values_may_hold_arbitrary_bytes() {
    let mut store = store_at(0);
    let every_byte: Vec<u8> = (0..=u8::MAX).collect();

    store.put("binary", every_byte.clone()).unwrap();
    store.put("empty", Vec::new()).unwrap();

    assert_eq!(store.get("binary").unwrap().unwrap().value, every_byte);
    assert_eq!(store.get("empty").unwrap().unwrap().value, Vec::<u8>::new());
}

#[test]
fn each_overwrite_replaces_the_value_and_increments_the_version() {
    let mut store = store_at(0);
    store.put("key", "first").unwrap();

    let second_write = store.put("key", "second").unwrap();
    let third_write = store.put("key", "third").unwrap();

    assert_eq!(second_write.version, 2);
    assert_eq!(third_write.version, 3);
    assert_eq!(store.get("key"), Ok(Some(entry("key", "third", 3, None))));
}

#[test]
fn versions_of_different_keys_are_independent() {
    let mut store = store_at(0);
    store.put("busy", "1").unwrap();
    store.put("busy", "2").unwrap();

    let other_write = store.put("other", "1").unwrap();

    assert_eq!(other_write.version, 1);
    assert_eq!(store.get("busy").unwrap().unwrap().version, 2);
}

#[test]
fn deleting_a_live_key_removes_it() {
    let mut store = store_at(0);
    store.put("key", "value").unwrap();

    let was_removed = store.delete("key");

    assert_eq!(was_removed, Ok(true));
    assert_eq!(store.get("key"), Ok(None));
    assert!(store.is_empty());
}

#[test]
fn deleting_an_absent_key_returns_false_and_changes_nothing() {
    let mut store = store_at(0);
    store.put("other", "value").unwrap();

    let was_removed = store.delete("missing");

    assert_eq!(was_removed, Ok(false));
    assert_eq!(store.len(), 1);
}

#[test]
fn recreating_a_deleted_key_restarts_at_version_one() {
    let mut store = store_at(0);
    store.put("key", "first").unwrap();
    store.put("key", "second").unwrap();
    store.delete("key").unwrap();

    let metadata = store.put("key", "recreated").unwrap();

    assert_eq!(metadata.version, 1);
}

#[test]
fn live_count_tracks_distinct_keys() {
    let mut store = store_at(0);

    store.put("a", "1").unwrap();
    store.put("b", "1").unwrap();
    store.put("b", "2").unwrap();

    assert_eq!(store.len(), 2);
    assert!(!store.is_empty());
}
