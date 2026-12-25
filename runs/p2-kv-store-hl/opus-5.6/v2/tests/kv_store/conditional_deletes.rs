use p2_kv_store::{KvError, WriteOptions};

use crate::{new_manual_store, read_value};

#[test]
fn matching_version_deletes_the_key() {
    let mut store = new_manual_store();
    store.set("a", "1").unwrap();
    store.set("a", "2").unwrap();

    let was_deleted = store.delete_if_version("a", 2).unwrap();

    assert!(was_deleted);
    assert_eq!(read_value(&store, "a"), None);
}

#[test]
fn mismatched_version_fails_and_keeps_the_entry() {
    let mut store = new_manual_store();
    store.set("a", "1").unwrap();
    store.set("a", "2").unwrap();

    let result = store.delete_if_version("a", 1);

    assert_eq!(
        result,
        Err(KvError::VersionMismatch {
            key: "a".to_string(),
            expected: 1,
            actual: Some(2),
        })
    );
    assert_eq!(read_value(&store, "a"), Some(b"2".as_slice()));
}

#[test]
fn absent_key_fails_with_no_actual_version() {
    let mut store = new_manual_store();

    let result = store.delete_if_version("a", 1);

    assert_eq!(
        result,
        Err(KvError::VersionMismatch {
            key: "a".to_string(),
            expected: 1,
            actual: None,
        })
    );
}

#[test]
fn expired_key_fails_with_no_actual_version() {
    let mut store = new_manual_store();
    store
        .set_with("a", "1", WriteOptions::new().ttl_millis(100))
        .unwrap();
    store.clock().advance(100);

    let result = store.delete_if_version("a", 1);

    assert_eq!(
        result,
        Err(KvError::VersionMismatch {
            key: "a".to_string(),
            expected: 1,
            actual: None,
        })
    );
}
