use p2_kv_store::{KvError, WriteOptions};

use crate::support::store_at;

#[test]
fn reading_an_empty_key_is_rejected() {
    let store = store_at(0);

    assert_eq!(store.get(""), Err(KvError::EmptyKey));
}

#[test]
fn writing_an_empty_key_is_rejected() {
    let mut store = store_at(0);

    let result = store.put("", "value");

    assert_eq!(result, Err(KvError::EmptyKey));
    assert!(store.is_empty());
}

#[test]
fn empty_key_takes_precedence_over_failing_preconditions() {
    let mut store = store_at(0);
    let failing_options = WriteOptions::new().only_if_present().expected_version(7);

    let result = store.put_with_options("", "value", failing_options);

    assert_eq!(result, Err(KvError::EmptyKey));
}

#[test]
fn deleting_an_empty_key_is_rejected() {
    let mut store = store_at(0);

    assert_eq!(store.delete(""), Err(KvError::EmptyKey));
}

#[test]
fn conditionally_deleting_an_empty_key_is_rejected() {
    let mut store = store_at(0);

    assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
}

#[test]
fn whitespace_key_is_not_empty() {
    let mut store = store_at(0);

    store.put(" ", "value").unwrap();

    assert_eq!(store.get(" ").unwrap().unwrap().key, " ");
}
