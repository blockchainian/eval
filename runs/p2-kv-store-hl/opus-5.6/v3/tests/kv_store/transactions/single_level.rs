use p2_kv_store::{KvError, WriteOptions};

use crate::support::{all_entries, entry, put_with_ttl, store_at};

#[test]
fn commit_without_a_transaction_fails() {
    let mut store = store_at(0);

    assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
}

#[test]
fn rollback_without_a_transaction_fails() {
    let mut store = store_at(0);

    assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
}

#[test]
fn finished_transaction_cannot_be_finished_again() {
    let mut store = store_at(0);
    store.begin_transaction();
    store.commit().unwrap();

    assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
    assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
}

#[test]
fn uncommitted_write_is_readable_and_continues_the_version() {
    let mut store = store_at(0);
    store.put("key", "original").unwrap();
    store.begin_transaction();

    let metadata = store.put("key", "changed").unwrap();

    assert_eq!(metadata.version, 2);
    assert_eq!(store.get("key"), Ok(Some(entry("key", "changed", 2, None))));
}

#[test]
fn uncommitted_delete_hides_the_stored_entry() {
    let mut store = store_at(0);
    store.put("key", "original").unwrap();
    store.begin_transaction();

    let first_delete = store.delete("key");
    let second_delete = store.delete("key");

    assert_eq!(first_delete, Ok(true));
    assert_eq!(second_delete, Ok(false));
    assert_eq!(store.get("key"), Ok(None));
}

#[test]
fn preconditions_see_an_uncommitted_delete() {
    let mut store = store_at(0);
    store.put("key", "first").unwrap();
    store.put("key", "second").unwrap();
    store.begin_transaction();
    store.delete("key").unwrap();

    let metadata = store
        .put_with_options("key", "recreated", WriteOptions::new().only_if_absent())
        .unwrap();

    assert_eq!(metadata.version, 1);
}

#[test]
fn live_count_and_emptiness_follow_uncommitted_changes() {
    let mut store = store_at(0);
    store.put("stored", "value").unwrap();
    store.begin_transaction();

    store.put("added", "value").unwrap();
    let count_after_write = store.len();
    store.delete("added").unwrap();
    store.delete("stored").unwrap();

    assert_eq!(count_after_write, 2);
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
}

#[test]
fn commit_makes_writes_and_deletes_permanent() {
    let mut store = store_at(0);
    store.put("deleted", "value").unwrap();
    store.put("overwritten", "original").unwrap();
    store.begin_transaction();
    store.delete("deleted").unwrap();
    store.put("overwritten", "changed").unwrap();

    store.commit().unwrap();

    assert_eq!(store.transaction_depth(), 0);
    assert_eq!(
        all_entries(&store),
        [entry("overwritten", "changed", 2, None)]
    );
}

#[test]
fn rollback_restores_original_values_versions_and_ttls() {
    let mut store = store_at(0);
    store.put("deleted", "first").unwrap();
    store.put("deleted", "second").unwrap();
    put_with_ttl(&mut store, "overwritten", "original", 100);
    let entries_before = all_entries(&store);
    store.begin_transaction();
    store.delete("deleted").unwrap();
    store.put("overwritten", "changed").unwrap();
    store.put("overwritten", "changed again").unwrap();
    store.put("added", "value").unwrap();

    store.rollback().unwrap();

    assert_eq!(store.transaction_depth(), 0);
    assert_eq!(all_entries(&store), entries_before);
}

#[test]
fn rollback_keeps_changes_committed_by_an_earlier_transaction() {
    let mut store = store_at(0);
    store.begin_transaction();
    store.put("key", "committed").unwrap();
    store.commit().unwrap();
    store.begin_transaction();
    store.put("key", "discarded").unwrap();

    store.rollback().unwrap();

    assert_eq!(
        store.get("key"),
        Ok(Some(entry("key", "committed", 1, None)))
    );
}
