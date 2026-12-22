use p2_kv_store::KvError;

use crate::{new_store, read_version, set_with_ttl};

fn version_mismatch(expected: u64, actual: Option<u64>) -> KvError {
    KvError::VersionMismatch {
        key: "a".to_owned(),
        expected,
        actual,
    }
}

#[test]
fn removes_the_key_when_the_version_matches() {
    let mut store = new_store();
    store.set("a", "1").unwrap();
    store.set("a", "2").unwrap();

    assert_eq!(store.delete_if_version("a", 2), Ok(true));
    assert_eq!(store.get("a"), Ok(None));
}

#[test]
fn keeps_the_key_when_the_version_differs() {
    let mut store = new_store();
    store.set("a", "1").unwrap();

    let result = store.delete_if_version("a", 2);

    assert_eq!(result, Err(version_mismatch(2, Some(1))));
    assert_eq!(read_version(&store, "a"), Some(1));
}

#[test]
fn reports_a_mismatch_for_an_absent_key() {
    let mut store = new_store();

    let result = store.delete_if_version("a", 1);

    assert_eq!(result, Err(version_mismatch(1, None)));
}

#[test]
fn reports_a_mismatch_for_an_expired_key() {
    let mut store = new_store();
    set_with_ttl(&mut store, "a", "1", 10);
    store.clock().advance(10);

    let result = store.delete_if_version("a", 1);

    assert_eq!(result, Err(version_mismatch(1, None)));
}
