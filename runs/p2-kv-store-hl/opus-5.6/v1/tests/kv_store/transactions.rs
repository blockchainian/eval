use p2_kv_store::KvError;

use crate::{new_manual_store, read_value, read_version, scan_keys};

#[test]
fn commit_and_rollback_fail_without_an_active_transaction() {
    let mut store = new_manual_store();

    assert_eq!(
        store.commit_transaction(),
        Err(KvError::NoActiveTransaction)
    );
    assert_eq!(
        store.rollback_transaction(),
        Err(KvError::NoActiveTransaction)
    );
}

#[test]
fn depth_tracks_begin_commit_and_rollback() {
    let mut store = new_manual_store();
    assert_eq!(store.transaction_depth(), 0);

    store.begin_transaction();
    store.begin_transaction();
    assert_eq!(store.transaction_depth(), 2);

    store.commit_transaction().unwrap();
    assert_eq!(store.transaction_depth(), 1);

    store.rollback_transaction().unwrap();
    assert_eq!(store.transaction_depth(), 0);
}

#[test]
fn committed_writes_and_deletes_become_permanent() {
    let mut store = new_manual_store();
    store.set("deleted", "1").unwrap();
    store.begin_transaction();
    store.set("created", "1").unwrap();
    store.delete("deleted").unwrap();

    store.commit_transaction().unwrap();

    assert_eq!(scan_keys(&store, "", None), ["created"]);
}

#[test]
fn rollback_discards_writes_and_restores_deleted_entries() {
    let mut store = new_manual_store();
    store.set("deleted", "1").unwrap();
    store.begin_transaction();
    store.set("created", "1").unwrap();
    store.delete("deleted").unwrap();

    store.rollback_transaction().unwrap();

    assert_eq!(scan_keys(&store, "", None), ["deleted"]);
}

#[test]
fn deeper_transactions_read_uncommitted_writes_of_every_outer_scope() {
    let mut store = new_manual_store();
    store.set("base", "0").unwrap();
    store.begin_transaction();
    store.set("first", "1").unwrap();
    store.begin_transaction();
    store.set("second", "2").unwrap();
    store.begin_transaction();
    store.set("third", "3").unwrap();

    assert_eq!(read_value(&store, "base"), Some(b"0".as_slice()));
    assert_eq!(read_value(&store, "first"), Some(b"1".as_slice()));
    assert_eq!(read_value(&store, "second"), Some(b"2".as_slice()));
    assert_eq!(read_value(&store, "third"), Some(b"3".as_slice()));
}

#[test]
fn deletes_shadow_entries_from_the_store_and_outer_transactions() {
    let mut store = new_manual_store();
    store.set("base", "1").unwrap();
    store.begin_transaction();
    store.set("outer", "1").unwrap();
    store.begin_transaction();

    let was_base_deleted = store.delete("base").unwrap();
    let was_outer_deleted = store.delete("outer").unwrap();
    let was_base_deleted_again = store.delete("base").unwrap();

    assert!(was_base_deleted);
    assert!(was_outer_deleted);
    assert!(!was_base_deleted_again);
    assert_eq!(read_value(&store, "base"), None);
    assert_eq!(read_value(&store, "outer"), None);
    assert!(store.is_empty());
}

#[test]
fn length_reflects_uncommitted_changes() {
    let mut store = new_manual_store();
    store.set("a", "1").unwrap();
    store.set("b", "1").unwrap();
    store.begin_transaction();

    store.set("a", "2").unwrap();
    store.delete("b").unwrap();
    store.set("c", "1").unwrap();
    store.set("d", "1").unwrap();
    assert_eq!(store.len(), 3);

    store.rollback_transaction().unwrap();
    assert_eq!(store.len(), 2);
}

#[test]
fn outer_rollback_discards_changes_committed_by_the_inner_transaction() {
    let mut store = new_manual_store();
    store.set("a", "base").unwrap();
    store.begin_transaction();
    store.begin_transaction();
    store.set("a", "inner").unwrap();

    store.commit_transaction().unwrap();
    assert_eq!(read_value(&store, "a"), Some(b"inner".as_slice()));

    store.rollback_transaction().unwrap();
    assert_eq!(read_value(&store, "a"), Some(b"base".as_slice()));
}

#[test]
fn outer_commit_keeps_only_outer_changes_after_an_inner_rollback() {
    let mut store = new_manual_store();
    store.begin_transaction();
    store.set("a", "outer").unwrap();
    store.begin_transaction();
    store.set("a", "inner").unwrap();
    store.set("b", "inner").unwrap();

    store.rollback_transaction().unwrap();
    assert_eq!(read_value(&store, "a"), Some(b"outer".as_slice()));

    store.commit_transaction().unwrap();
    assert_eq!(read_value(&store, "a"), Some(b"outer".as_slice()));
    assert_eq!(read_value(&store, "b"), None);
}

#[test]
fn committing_three_levels_applies_every_change() {
    let mut store = new_manual_store();
    store.set("base", "0").unwrap();
    store.begin_transaction();
    store.set("a", "1").unwrap();
    store.begin_transaction();
    store.set("a", "2").unwrap();
    store.set("b", "2").unwrap();
    store.begin_transaction();
    store.set("b", "3").unwrap();
    store.delete("base").unwrap();

    for _ in 0..3 {
        store.commit_transaction().unwrap();
    }

    assert_eq!(scan_keys(&store, "", None), ["a", "b"]);
    assert_eq!(read_value(&store, "a"), Some(b"2".as_slice()));
    assert_eq!(read_value(&store, "b"), Some(b"3".as_slice()));
}

#[test]
fn rolling_back_the_middle_of_three_levels_discards_its_committed_child() {
    let mut store = new_manual_store();
    store.begin_transaction();
    store.set("a", "first").unwrap();
    store.begin_transaction();
    store.set("a", "second").unwrap();
    store.begin_transaction();
    store.delete("a").unwrap();

    store.commit_transaction().unwrap();
    store.rollback_transaction().unwrap();
    store.commit_transaction().unwrap();

    assert_eq!(read_value(&store, "a"), Some(b"first".as_slice()));
}

#[test]
fn versions_continue_from_the_outer_entry_and_survive_commit() {
    let mut store = new_manual_store();
    store.set("a", "1").unwrap();
    store.begin_transaction();
    store.set("a", "2").unwrap();
    store.begin_transaction();

    let metadata = store.set("a", "3").unwrap();
    store.commit_transaction().unwrap();
    store.commit_transaction().unwrap();

    assert_eq!(metadata.version, 3);
    assert_eq!(read_version(&store, "a"), Some(3));
}

#[test]
fn versions_continue_from_the_restored_entry_after_rollback() {
    let mut store = new_manual_store();
    store.set("a", "1").unwrap();
    store.begin_transaction();
    store.set("a", "2").unwrap();
    store.set("a", "3").unwrap();
    store.rollback_transaction().unwrap();

    let metadata = store.set("a", "4").unwrap();

    assert_eq!(metadata.version, 2);
}

#[test]
fn recreating_a_key_deleted_in_the_transaction_restarts_at_version_one() {
    let mut store = new_manual_store();
    store.set("a", "1").unwrap();
    store.set("a", "2").unwrap();
    store.begin_transaction();
    store.delete("a").unwrap();

    let metadata = store.set("a", "3").unwrap();

    assert_eq!(metadata.version, 1);
}

#[test]
fn deeply_nested_transactions_commit_to_the_store() {
    const DEPTH: usize = 10_000;
    let mut store = new_manual_store();
    store.set("a", "base").unwrap();
    for _ in 0..DEPTH {
        store.begin_transaction();
        store.set("a", "nested").unwrap();
    }
    assert_eq!(store.transaction_depth(), DEPTH);

    for _ in 0..DEPTH {
        store.commit_transaction().unwrap();
    }

    assert_eq!(store.transaction_depth(), 0);
    assert_eq!(read_value(&store, "a"), Some(b"nested".as_slice()));
    assert_eq!(read_version(&store, "a"), Some(DEPTH as u64 + 1));
}
