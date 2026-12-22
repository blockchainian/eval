use p2_kv_store::{PutOptions, StoreError};

use crate::{create_store, read_version};

fn version_mismatch(expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: "user".to_owned(),
        expected,
        actual,
    }
}

#[test]
fn removes_the_key_on_a_matching_version() {
    let mut store = create_store();
    store.put("user", "alice").unwrap();
    store.put("user", "bob").unwrap();

    assert_eq!(store.delete_if_version("user", 2), Ok(true));
    assert_eq!(store.get("user"), Ok(None));
}

#[test]
fn keeps_the_key_on_a_different_version() {
    let mut store = create_store();
    store.put("user", "alice").unwrap();

    let result = store.delete_if_version("user", 2);

    assert_eq!(result, Err(version_mismatch(2, Some(1))));
    assert_eq!(read_version(&store, "user"), Some(1));
}

#[test]
fn fails_on_an_absent_key() {
    let mut store = create_store();

    let result = store.delete_if_version("user", 1);

    assert_eq!(result, Err(version_mismatch(1, None)));
}

#[test]
fn fails_on_an_expired_key() {
    let mut store = create_store();
    store
        .put_with_options("user", "alice", PutOptions::new().ttl_ms(10))
        .unwrap();
    store.clock().advance_ms(10);

    let result = store.delete_if_version("user", 1);

    assert_eq!(result, Err(version_mismatch(1, None)));
}
