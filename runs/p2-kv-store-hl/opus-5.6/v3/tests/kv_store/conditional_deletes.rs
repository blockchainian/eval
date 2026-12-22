use p2_kv_store::KvError;

use crate::support::{entry, put_with_ttl, store_at};

#[test]
fn matching_version_removes_the_key() {
    let mut store = store_at(0);
    store.put("key", "first").unwrap();
    store.put("key", "second").unwrap();

    let was_removed = store.delete_if_version("key", 2);

    assert_eq!(was_removed, Ok(true));
    assert_eq!(store.get("key"), Ok(None));
}

#[test]
fn mismatched_version_fails_and_keeps_the_entry() {
    let mut store = store_at(0);
    put_with_ttl(&mut store, "key", "value", 100);

    let result = store.delete_if_version("key", 2);

    assert_eq!(
        result,
        Err(KvError::VersionMismatch {
            key: "key".to_owned(),
            expected: 2,
            actual: Some(1),
        })
    );
    assert_eq!(
        store.get("key"),
        Ok(Some(entry("key", "value", 1, Some(100))))
    );
}

#[test]
fn absent_key_fails_with_no_actual_version() {
    let mut store = store_at(0);

    let result = store.delete_if_version("key", 1);

    assert_eq!(
        result,
        Err(KvError::VersionMismatch {
            key: "key".to_owned(),
            expected: 1,
            actual: None,
        })
    );
}

#[test]
fn expired_key_fails_even_with_its_former_version() {
    let mut store = store_at(0);
    put_with_ttl(&mut store, "key", "value", 100);
    store.clock().advance_ms(100);

    let result = store.delete_if_version("key", 1);

    assert_eq!(
        result,
        Err(KvError::VersionMismatch {
            key: "key".to_owned(),
            expected: 1,
            actual: None,
        })
    );
}
