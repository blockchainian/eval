use p2_kv_store::{KvStore, ManualClock, WriteOptions};

use crate::{new_manual_store, read_value, read_version, START_MILLIS};

#[test]
fn ttl_sets_expiration_relative_to_the_current_time() {
    let mut store = new_manual_store();

    let metadata = store
        .set_with("session", "1", WriteOptions::new().ttl_millis(100))
        .unwrap();

    let entry = store.get("session").unwrap().unwrap();
    assert_eq!(metadata.expires_at_millis, Some(START_MILLIS + 100));
    assert_eq!(entry.expires_at_millis(), Some(START_MILLIS + 100));
}

#[test]
fn entry_is_visible_until_the_exact_expiration_boundary() {
    let mut store = new_manual_store();
    store
        .set_with("session", "1", WriteOptions::new().ttl_millis(100))
        .unwrap();

    store.clock().advance(99);
    assert_eq!(read_value(&store, "session"), Some(b"1".as_slice()));

    store.clock().advance(1);
    assert_eq!(read_value(&store, "session"), None);
}

#[test]
fn zero_ttl_expires_immediately() {
    let mut store = new_manual_store();

    let metadata = store
        .set_with("session", "1", WriteOptions::new().ttl_millis(0))
        .unwrap();

    assert_eq!(metadata.expires_at_millis, Some(START_MILLIS));
    assert_eq!(read_value(&store, "session"), None);
}

#[test]
fn ttl_addition_saturates_at_the_maximum_timestamp() {
    let mut store = KvStore::with_clock(ManualClock::new(u64::MAX - 5));

    let metadata = store
        .set_with("session", "1", WriteOptions::new().ttl_millis(10))
        .unwrap();

    assert_eq!(metadata.expires_at_millis, Some(u64::MAX));
    assert_eq!(read_value(&store, "session"), Some(b"1".as_slice()));
}

#[test]
fn overwriting_without_a_ttl_clears_the_expiration() {
    let mut store = new_manual_store();
    store
        .set_with("session", "1", WriteOptions::new().ttl_millis(100))
        .unwrap();

    let metadata = store.set("session", "2").unwrap();
    store.clock().advance(100);

    assert_eq!(metadata.version, 2);
    assert_eq!(metadata.expires_at_millis, None);
    assert_eq!(read_value(&store, "session"), Some(b"2".as_slice()));
}

#[test]
fn recreating_an_expired_key_restarts_at_version_one() {
    let mut store = new_manual_store();
    store.set("session", "1").unwrap();
    store
        .set_with("session", "2", WriteOptions::new().ttl_millis(100))
        .unwrap();
    store.clock().advance(100);

    let metadata = store.set("session", "3").unwrap();

    assert_eq!(metadata.version, 1);
}

#[test]
fn expired_entries_are_excluded_from_length_and_emptiness() {
    let mut store = new_manual_store();
    store
        .set_with("session", "1", WriteOptions::new().ttl_millis(100))
        .unwrap();

    store.clock().advance(100);

    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
}

#[test]
fn deleting_an_expired_key_returns_false() {
    let mut store = new_manual_store();
    store
        .set_with("session", "1", WriteOptions::new().ttl_millis(100))
        .unwrap();
    store.clock().advance(100);

    let was_deleted = store.delete("session").unwrap();

    assert!(!was_deleted);
}

#[test]
fn purge_removes_and_counts_only_expired_entries() {
    let mut store = new_manual_store();
    store.set("permanent", "1").unwrap();
    store
        .set_with("long", "1", WriteOptions::new().ttl_millis(500))
        .unwrap();
    store
        .set_with("short-a", "1", WriteOptions::new().ttl_millis(100))
        .unwrap();
    store
        .set_with("short-b", "1", WriteOptions::new().ttl_millis(100))
        .unwrap();
    store.clock().advance(100);

    let first_purge_count = store.purge_expired();
    let second_purge_count = store.purge_expired();

    assert_eq!(first_purge_count, 2);
    assert_eq!(second_purge_count, 0);
    assert_eq!(store.len(), 2);
}

#[test]
fn purge_in_a_transaction_keeps_the_outer_entry_shadowed_until_rollback() {
    let mut store = new_manual_store();
    store.set("a", "outer").unwrap();
    store.begin_transaction();
    store
        .set_with("a", "inner", WriteOptions::new().ttl_millis(100))
        .unwrap();
    store.clock().advance(100);

    let purged_count = store.purge_expired();

    assert_eq!(purged_count, 1);
    assert_eq!(read_value(&store, "a"), None);
    assert!(store.is_empty());

    store.rollback_transaction().unwrap();

    assert_eq!(read_value(&store, "a"), Some(b"outer".as_slice()));
    assert_eq!(read_version(&store, "a"), Some(1));
}

#[test]
fn committing_a_purged_entry_removes_the_outer_entry() {
    let mut store = new_manual_store();
    store.set("a", "outer").unwrap();
    store.begin_transaction();
    store
        .set_with("a", "inner", WriteOptions::new().ttl_millis(100))
        .unwrap();
    store.clock().advance(100);
    store.purge_expired();

    store.commit_transaction().unwrap();

    assert_eq!(read_value(&store, "a"), None);
}

#[test]
fn purge_in_a_transaction_ignores_expired_entries_of_outer_scopes() {
    let mut store = new_manual_store();
    store
        .set_with("base", "1", WriteOptions::new().ttl_millis(100))
        .unwrap();
    store.begin_transaction();
    store
        .set_with("parent", "1", WriteOptions::new().ttl_millis(100))
        .unwrap();
    store.begin_transaction();
    store.clock().advance(100);

    let innermost_purge_count = store.purge_expired();
    store.rollback_transaction().unwrap();
    let parent_purge_count = store.purge_expired();
    store.rollback_transaction().unwrap();
    let base_purge_count = store.purge_expired();

    assert_eq!(innermost_purge_count, 0);
    assert_eq!(parent_purge_count, 1);
    assert_eq!(base_purge_count, 1);
}
