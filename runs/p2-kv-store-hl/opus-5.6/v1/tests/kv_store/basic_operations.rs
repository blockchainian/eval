use p2_kv_store::{KvError, WriteMetadata};

use crate::{new_manual_store, read_value};

#[test]
fn written_entry_is_returned_in_full() {
    let mut store = new_manual_store();

    let metadata = store.set("user", "alice").unwrap();

    let entry = store.get("user").unwrap().unwrap();
    assert_eq!(
        metadata,
        WriteMetadata {
            version: 1,
            expires_at_millis: None,
        }
    );
    assert_eq!(entry.key(), "user");
    assert_eq!(entry.value(), b"alice");
    assert_eq!(entry.version(), 1);
    assert_eq!(entry.expires_at_millis(), None);
}

#[test]
fn reading_a_missing_key_succeeds_with_no_entry() {
    let store = new_manual_store();

    let result = store.get("missing");

    assert_eq!(result, Ok(None));
}

#[test]
fn non_utf8_values_are_preserved() {
    let mut store = new_manual_store();
    let binary_value = vec![0x00, 0xff, 0xfe, 0x80];

    store.set("binary", binary_value.clone()).unwrap();

    assert_eq!(
        read_value(&store, "binary"),
        Some(binary_value.as_slice())
    );
}

#[test]
fn overwriting_replaces_the_value_and_increments_only_that_keys_version() {
    let mut store = new_manual_store();
    store.set("a", "first").unwrap();
    store.set("b", "other").unwrap();

    let metadata = store.set("a", "second").unwrap();

    assert_eq!(metadata.version, 2);
    assert_eq!(read_value(&store, "a"), Some(b"second".as_slice()));
    assert_eq!(store.get("b").unwrap().unwrap().version(), 1);
}

#[test]
fn delete_removes_a_live_key() {
    let mut store = new_manual_store();
    store.set("a", "1").unwrap();

    let was_deleted = store.delete("a").unwrap();

    assert!(was_deleted);
    assert_eq!(read_value(&store, "a"), None);
}

#[test]
fn deleting_an_absent_key_returns_false() {
    let mut store = new_manual_store();

    let was_deleted = store.delete("missing").unwrap();

    assert!(!was_deleted);
}

#[test]
fn recreating_a_deleted_key_restarts_at_version_one() {
    let mut store = new_manual_store();
    store.set("a", "1").unwrap();
    store.set("a", "2").unwrap();
    store.delete("a").unwrap();

    let metadata = store.set("a", "3").unwrap();

    assert_eq!(metadata.version, 1);
}

#[test]
fn length_and_emptiness_track_distinct_live_keys() {
    let mut store = new_manual_store();
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());

    store.set("a", "1").unwrap();
    store.set("a", "2").unwrap();
    store.set("b", "1").unwrap();

    assert_eq!(store.len(), 2);
    assert!(!store.is_empty());

    store.delete("a").unwrap();
    store.delete("b").unwrap();

    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
}

#[test]
fn empty_key_is_rejected_by_every_keyed_operation() {
    let mut store = new_manual_store();

    assert_eq!(store.get(""), Err(KvError::EmptyKey));
    assert_eq!(store.set("", "1"), Err(KvError::EmptyKey));
    assert_eq!(store.delete(""), Err(KvError::EmptyKey));
    assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
    assert!(store.is_empty());
}
