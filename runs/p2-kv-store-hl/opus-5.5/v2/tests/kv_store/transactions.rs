use p2_kv_store::KvError;

use crate::{store, value_of};

#[test]
fn commit_and_rollback_without_transaction_fail() {
    let mut store = store();

    assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
    assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
    assert_eq!(store.depth(), 0);
}

#[test]
fn depth_tracks_begin_commit_and_rollback() {
    let mut store = store();
    let mut depths = vec![store.depth()];

    for _ in 0..3 {
        store.begin();
        depths.push(store.depth());
    }
    store.commit().unwrap();
    depths.push(store.depth());
    store.rollback().unwrap();
    depths.push(store.depth());
    store.commit().unwrap();
    depths.push(store.depth());

    assert_eq!(depths, vec![0, 1, 2, 3, 2, 1, 0]);
    assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
}

#[test]
fn single_transaction_reads_own_writes_and_commits() {
    let mut store = store();
    store.put("keep", b"base".to_vec()).unwrap();
    store.put("drop", b"base".to_vec()).unwrap();
    store.begin();

    let meta = store.put("keep", b"tx".to_vec()).unwrap();
    store.put("new", b"tx".to_vec()).unwrap();
    store.delete("drop").unwrap();

    assert_eq!(meta.version, 2);
    assert_eq!(value_of(&store, "keep"), Some(b"tx".to_vec()));
    assert_eq!(store.get("drop"), Ok(None));
    assert_eq!(store.len(), 2);

    store.commit().unwrap();
    assert_eq!(value_of(&store, "keep"), Some(b"tx".to_vec()));
    assert_eq!(store.get("keep").unwrap().unwrap().version, 2);
    assert_eq!(value_of(&store, "new"), Some(b"tx".to_vec()));
    assert_eq!(store.get("drop"), Ok(None));
    assert_eq!(store.len(), 2);
}

#[test]
fn single_transaction_rollback_restores_store() {
    let mut store = store();
    store.put("k", b"base".to_vec()).unwrap();
    store.begin();
    store.put("k", b"tx".to_vec()).unwrap();
    store.put("other", b"tx".to_vec()).unwrap();

    store.rollback().unwrap();

    assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
    assert_eq!(store.get("k").unwrap().unwrap().version, 1);
    assert_eq!(store.get("other"), Ok(None));
    assert_eq!(store.len(), 1);
}

#[test]
fn delete_shadows_outer_scopes_and_versions_restart() {
    let mut store = store();
    store.put("k", b"base".to_vec()).unwrap();
    store.begin();
    store.delete("k").unwrap();
    store.begin();

    assert_eq!(store.get("k"), Ok(None));
    assert_eq!(store.delete("k"), Ok(false));
    assert!(store.is_empty());
    assert_eq!(store.put("k", b"inner".to_vec()).unwrap().version, 1);

    store.rollback().unwrap();
    assert_eq!(store.get("k"), Ok(None));
    store.rollback().unwrap();
    assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
}

#[test]
fn nested_writes_are_visible_in_deeper_transactions() {
    let mut store = store();
    store.begin();
    store.put("outer", b"1".to_vec()).unwrap();
    store.begin();
    store.begin();

    assert_eq!(value_of(&store, "outer"), Some(b"1".to_vec()));
    assert_eq!(store.put("outer", b"3".to_vec()).unwrap().version, 2);
}

#[test]
fn inner_commit_then_outer_rollback_discards_everything() {
    let mut store = store();
    store.put("k", b"base".to_vec()).unwrap();
    store.begin();
    store.put("a", b"outer".to_vec()).unwrap();
    store.begin();
    store.put("k", b"inner".to_vec()).unwrap();
    store.put("b", b"inner".to_vec()).unwrap();

    store.commit().unwrap();
    assert_eq!(store.depth(), 1);
    assert_eq!(value_of(&store, "k"), Some(b"inner".to_vec()));
    assert_eq!(value_of(&store, "b"), Some(b"inner".to_vec()));

    store.rollback().unwrap();
    assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
    assert_eq!(store.get("a"), Ok(None));
    assert_eq!(store.get("b"), Ok(None));
    assert_eq!(store.len(), 1);
}

#[test]
fn inner_rollback_then_outer_commit_keeps_outer_changes() {
    let mut store = store();
    store.put("k", b"base".to_vec()).unwrap();
    store.begin();
    store.put("k", b"outer".to_vec()).unwrap();
    store.begin();
    store.put("k", b"inner".to_vec()).unwrap();
    store.delete("k").unwrap();
    store.put("b", b"inner".to_vec()).unwrap();

    store.rollback().unwrap();
    assert_eq!(value_of(&store, "k"), Some(b"outer".to_vec()));
    assert_eq!(store.get("b"), Ok(None));

    store.commit().unwrap();
    assert_eq!(store.depth(), 0);
    assert_eq!(value_of(&store, "k"), Some(b"outer".to_vec()));
    assert_eq!(store.get("k").unwrap().unwrap().version, 2);
    assert_eq!(store.get("b"), Ok(None));
}

#[test]
fn three_levels_commit_fully_into_store() {
    let mut store = store();
    store.put("gone", b"base".to_vec()).unwrap();
    store.begin();
    store.put("l1", b"1".to_vec()).unwrap();
    store.begin();
    store.put("l2", b"2".to_vec()).unwrap();
    store.delete("gone").unwrap();
    store.begin();
    store.put("l3", b"3".to_vec()).unwrap();
    store.put("l1", b"1b".to_vec()).unwrap();

    for _ in 0..3 {
        store.commit().unwrap();
    }

    assert_eq!(store.depth(), 0);
    assert_eq!(value_of(&store, "l1"), Some(b"1b".to_vec()));
    assert_eq!(store.get("l1").unwrap().unwrap().version, 2);
    assert_eq!(value_of(&store, "l2"), Some(b"2".to_vec()));
    assert_eq!(value_of(&store, "l3"), Some(b"3".to_vec()));
    assert_eq!(store.get("gone"), Ok(None));
    assert_eq!(store.len(), 3);
}

#[test]
fn three_levels_middle_rollback_discards_committed_innermost() {
    let mut store = store();
    store.begin();
    store.put("l1", b"1".to_vec()).unwrap();
    store.begin();
    store.put("l2", b"2".to_vec()).unwrap();
    store.begin();
    store.put("l3", b"3".to_vec()).unwrap();

    store.commit().unwrap();
    store.rollback().unwrap();
    store.commit().unwrap();

    assert_eq!(value_of(&store, "l1"), Some(b"1".to_vec()));
    assert_eq!(store.get("l2"), Ok(None));
    assert_eq!(store.get("l3"), Ok(None));
    assert_eq!(store.len(), 1);
}

#[test]
fn failed_conditional_writes_inside_transaction_change_nothing() {
    let mut store = store();
    store.put("k", b"base".to_vec()).unwrap();
    store.begin();

    assert!(store.delete_if_version("k", 7).is_err());
    assert_eq!(store.delete_if_version("k", 1), Ok(true));
    assert!(store.delete_if_version("k", 1).is_err());

    store.rollback().unwrap();
    assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
}
