use p2_kv_store::{KvError, KvStore, ManualClock, WriteOptions};

fn new_store() -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(1_000))
}

fn value_of(store: &KvStore<ManualClock>, key: &str) -> Option<Vec<u8>> {
    store.get(key).unwrap().map(|entry| entry.value)
}

fn version_of(store: &KvStore<ManualClock>, key: &str) -> Option<u64> {
    store.get(key).unwrap().map(|entry| entry.version)
}

mod depth {
    use super::*;

    #[test]
    fn starts_at_zero() {
        let store = new_store();

        assert_eq!(store.depth(), 0);
    }

    #[test]
    fn grows_with_each_begin() {
        let mut store = new_store();

        store.begin();
        assert_eq!(store.depth(), 1);

        store.begin();
        assert_eq!(store.depth(), 2);

        store.begin();
        assert_eq!(store.depth(), 3);
    }

    #[test]
    fn shrinks_with_each_commit_and_rollback() {
        let mut store = new_store();
        store.begin();
        store.begin();
        store.begin();

        store.commit().unwrap();
        assert_eq!(store.depth(), 2);

        store.rollback().unwrap();
        assert_eq!(store.depth(), 1);

        store.commit().unwrap();
        assert_eq!(store.depth(), 0);
    }

    #[test]
    fn stays_zero_after_failed_commit_or_rollback() {
        let mut store = new_store();

        let _ = store.commit();
        let _ = store.rollback();

        assert_eq!(store.depth(), 0);
    }
}

mod no_active_transaction {
    use super::*;

    #[test]
    fn commit_without_transaction_fails() {
        let mut store = new_store();

        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn rollback_without_transaction_fails() {
        let mut store = new_store();

        assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn commit_after_all_transactions_closed_fails() {
        let mut store = new_store();
        store.begin();
        store.begin();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn rollback_after_all_transactions_closed_fails() {
        let mut store = new_store();
        store.begin();
        store.rollback().unwrap();

        assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn failed_commit_leaves_data_unchanged() {
        let mut store = new_store();
        store.set("k", b"v".to_vec()).unwrap();

        let _ = store.commit();
        let _ = store.rollback();

        assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
        assert_eq!(version_of(&store, "k"), Some(1));
    }
}

mod single_level {
    use super::*;

    #[test]
    fn reads_its_own_write() {
        let mut store = new_store();
        store.begin();

        store.set("k", b"v".to_vec()).unwrap();

        assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
    }

    #[test]
    fn reads_store_entries_it_has_not_touched() {
        let mut store = new_store();
        store.set("k", b"base".to_vec()).unwrap();

        store.begin();

        assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
    }

    #[test]
    fn overwrite_shadows_store_value() {
        let mut store = new_store();
        store.set("k", b"base".to_vec()).unwrap();
        store.begin();

        store.set("k", b"tx".to_vec()).unwrap();

        assert_eq!(value_of(&store, "k"), Some(b"tx".to_vec()));
    }

    #[test]
    fn delete_shadows_store_entry() {
        let mut store = new_store();
        store.set("k", b"base".to_vec()).unwrap();
        store.begin();

        assert!(store.delete("k").unwrap());

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn delete_of_shadowed_key_returns_false() {
        let mut store = new_store();
        store.set("k", b"base".to_vec()).unwrap();
        store.begin();
        store.delete("k").unwrap();

        assert!(!store.delete("k").unwrap());
    }

    #[test]
    fn commit_makes_writes_and_deletes_permanent() {
        let mut store = new_store();
        store.set("keep", b"old".to_vec()).unwrap();
        store.set("gone", b"old".to_vec()).unwrap();
        store.begin();
        store.set("keep", b"new".to_vec()).unwrap();
        store.set("added", b"new".to_vec()).unwrap();
        store.delete("gone").unwrap();

        store.commit().unwrap();

        assert_eq!(value_of(&store, "keep"), Some(b"new".to_vec()));
        assert_eq!(value_of(&store, "added"), Some(b"new".to_vec()));
        assert_eq!(store.get("gone").unwrap(), None);
        assert_eq!(store.depth(), 0);
    }

    #[test]
    fn rollback_discards_writes_and_deletes() {
        let mut store = new_store();
        store.set("keep", b"old".to_vec()).unwrap();
        store.set("gone", b"old".to_vec()).unwrap();
        store.begin();
        store.set("keep", b"new".to_vec()).unwrap();
        store.set("added", b"new".to_vec()).unwrap();
        store.delete("gone").unwrap();

        store.rollback().unwrap();

        assert_eq!(value_of(&store, "keep"), Some(b"old".to_vec()));
        assert_eq!(store.get("added").unwrap(), None);
        assert_eq!(value_of(&store, "gone"), Some(b"old".to_vec()));
        assert_eq!(version_of(&store, "keep"), Some(1));
    }
}

mod nested_two_levels {
    use super::*;

    #[test]
    fn inner_reads_outer_uncommitted_write() {
        let mut store = new_store();
        store.begin();
        store.set("k", b"outer".to_vec()).unwrap();

        store.begin();

        assert_eq!(value_of(&store, "k"), Some(b"outer".to_vec()));
    }

    #[test]
    fn inner_reads_its_own_write_over_outer_write() {
        let mut store = new_store();
        store.begin();
        store.set("k", b"outer".to_vec()).unwrap();
        store.begin();

        store.set("k", b"inner".to_vec()).unwrap();

        assert_eq!(value_of(&store, "k"), Some(b"inner".to_vec()));
    }

    #[test]
    fn inner_delete_shadows_outer_write() {
        let mut store = new_store();
        store.begin();
        store.set("k", b"outer".to_vec()).unwrap();
        store.begin();

        assert!(store.delete("k").unwrap());

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn inner_delete_shadows_store_entry() {
        let mut store = new_store();
        store.set("k", b"base".to_vec()).unwrap();
        store.begin();
        store.begin();

        assert!(store.delete("k").unwrap());

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn inner_rollback_restores_outer_view() {
        let mut store = new_store();
        store.set("k", b"base".to_vec()).unwrap();
        store.begin();
        store.set("k", b"outer".to_vec()).unwrap();
        store.begin();
        store.delete("k").unwrap();

        store.rollback().unwrap();

        assert_eq!(value_of(&store, "k"), Some(b"outer".to_vec()));
    }

    #[test]
    fn inner_commit_is_visible_to_outer_but_not_yet_permanent() {
        let mut store = new_store();
        store.begin();
        store.begin();
        store.set("k", b"inner".to_vec()).unwrap();

        store.commit().unwrap();

        assert_eq!(store.depth(), 1);
        assert_eq!(value_of(&store, "k"), Some(b"inner".to_vec()));

        store.rollback().unwrap();

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn inner_commit_then_outer_rollback_discards_everything() {
        let mut store = new_store();
        store.set("base", b"base".to_vec()).unwrap();
        store.begin();
        store.set("outer", b"x".to_vec()).unwrap();
        store.begin();
        store.set("inner", b"x".to_vec()).unwrap();
        store.set("base", b"changed".to_vec()).unwrap();
        store.commit().unwrap();

        store.rollback().unwrap();

        assert_eq!(store.get("outer").unwrap(), None);
        assert_eq!(store.get("inner").unwrap(), None);
        assert_eq!(value_of(&store, "base"), Some(b"base".to_vec()));
        assert_eq!(version_of(&store, "base"), Some(1));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn inner_rollback_then_outer_commit_keeps_only_outer_changes() {
        let mut store = new_store();
        store.set("shared", b"base".to_vec()).unwrap();
        store.begin();
        store.set("outer", b"x".to_vec()).unwrap();
        store.set("shared", b"outer".to_vec()).unwrap();
        store.begin();
        store.set("inner", b"x".to_vec()).unwrap();
        store.set("shared", b"inner".to_vec()).unwrap();
        store.rollback().unwrap();

        store.commit().unwrap();

        assert_eq!(value_of(&store, "outer"), Some(b"x".to_vec()));
        assert_eq!(store.get("inner").unwrap(), None);
        assert_eq!(value_of(&store, "shared"), Some(b"outer".to_vec()));
        assert_eq!(version_of(&store, "shared"), Some(2));
        assert_eq!(store.depth(), 0);
    }

    #[test]
    fn inner_delete_committed_then_outer_commit_removes_store_entry() {
        let mut store = new_store();
        store.set("k", b"base".to_vec()).unwrap();
        store.begin();
        store.begin();
        store.delete("k").unwrap();
        store.commit().unwrap();

        store.commit().unwrap();

        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn full_commit_makes_all_changes_permanent() {
        let mut store = new_store();
        store.begin();
        store.set("outer", b"x".to_vec()).unwrap();
        store.begin();
        store.set("inner", b"x".to_vec()).unwrap();
        store.commit().unwrap();

        store.commit().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(value_of(&store, "outer"), Some(b"x".to_vec()));
        assert_eq!(value_of(&store, "inner"), Some(b"x".to_vec()));
        assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
        assert_eq!(value_of(&store, "inner"), Some(b"x".to_vec()));
    }
}

mod nested_three_levels {
    use super::*;

    fn open_three_levels(store: &mut KvStore<ManualClock>) {
        store.set("k", b"base".to_vec()).unwrap();

        store.begin();
        store.set("k", b"one".to_vec()).unwrap();
        store.set("level1", b"x".to_vec()).unwrap();

        store.begin();
        store.set("k", b"two".to_vec()).unwrap();
        store.set("level2", b"x".to_vec()).unwrap();

        store.begin();
        store.set("k", b"three".to_vec()).unwrap();
        store.set("level3", b"x".to_vec()).unwrap();
    }

    #[test]
    fn innermost_sees_all_levels() {
        let mut store = new_store();

        open_three_levels(&mut store);

        assert_eq!(store.depth(), 3);
        assert_eq!(value_of(&store, "k"), Some(b"three".to_vec()));
        assert_eq!(value_of(&store, "level1"), Some(b"x".to_vec()));
        assert_eq!(value_of(&store, "level2"), Some(b"x".to_vec()));
        assert_eq!(value_of(&store, "level3"), Some(b"x".to_vec()));
    }

    #[test]
    fn rollbacks_unwind_one_level_at_a_time() {
        let mut store = new_store();
        open_three_levels(&mut store);

        store.rollback().unwrap();
        assert_eq!(value_of(&store, "k"), Some(b"two".to_vec()));
        assert_eq!(store.get("level3").unwrap(), None);

        store.rollback().unwrap();
        assert_eq!(value_of(&store, "k"), Some(b"one".to_vec()));
        assert_eq!(store.get("level2").unwrap(), None);

        store.rollback().unwrap();
        assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
        assert_eq!(store.get("level1").unwrap(), None);
        assert_eq!(store.depth(), 0);
    }

    #[test]
    fn inner_commits_then_outermost_rollback_discards_everything() {
        let mut store = new_store();
        open_three_levels(&mut store);
        store.commit().unwrap();
        store.commit().unwrap();

        store.rollback().unwrap();

        assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
        assert_eq!(version_of(&store, "k"), Some(1));
        assert_eq!(store.get("level1").unwrap(), None);
        assert_eq!(store.get("level2").unwrap(), None);
        assert_eq!(store.get("level3").unwrap(), None);
    }

    #[test]
    fn middle_rollback_drops_committed_innermost_changes() {
        let mut store = new_store();
        open_three_levels(&mut store);
        store.commit().unwrap();
        store.rollback().unwrap();

        store.commit().unwrap();

        assert_eq!(value_of(&store, "k"), Some(b"one".to_vec()));
        assert_eq!(value_of(&store, "level1"), Some(b"x".to_vec()));
        assert_eq!(store.get("level2").unwrap(), None);
        assert_eq!(store.get("level3").unwrap(), None);
    }

    #[test]
    fn innermost_rollback_then_commits_keep_outer_two_levels() {
        let mut store = new_store();
        open_three_levels(&mut store);
        store.rollback().unwrap();
        store.commit().unwrap();

        store.commit().unwrap();

        assert_eq!(value_of(&store, "k"), Some(b"two".to_vec()));
        assert_eq!(value_of(&store, "level1"), Some(b"x".to_vec()));
        assert_eq!(value_of(&store, "level2"), Some(b"x".to_vec()));
        assert_eq!(store.get("level3").unwrap(), None);
    }

    #[test]
    fn full_commit_makes_every_level_permanent() {
        let mut store = new_store();
        open_three_levels(&mut store);

        store.commit().unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(value_of(&store, "k"), Some(b"three".to_vec()));
        assert_eq!(version_of(&store, "k"), Some(4));
        assert_eq!(store.len(), 4);
    }

    #[test]
    fn delete_at_third_level_shadows_store_and_outer_writes() {
        let mut store = new_store();
        open_three_levels(&mut store);

        store.delete("k").unwrap();
        store.delete("level1").unwrap();

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.get("level1").unwrap(), None);

        store.rollback().unwrap();

        assert_eq!(value_of(&store, "k"), Some(b"two".to_vec()));
        assert_eq!(value_of(&store, "level1"), Some(b"x".to_vec()));
    }
}

mod versions {
    use super::*;

    #[test]
    fn write_in_transaction_increments_store_version() {
        let mut store = new_store();
        store.set("k", b"v1".to_vec()).unwrap();
        store.set("k", b"v2".to_vec()).unwrap();
        store.begin();

        let meta = store.set("k", b"v3".to_vec()).unwrap();

        assert_eq!(meta.version, 3);
        assert_eq!(version_of(&store, "k"), Some(3));
    }

    #[test]
    fn inner_write_increments_outer_transaction_version() {
        let mut store = new_store();
        store.set("k", b"v1".to_vec()).unwrap();
        store.begin();
        store.set("k", b"v2".to_vec()).unwrap();
        store.begin();

        let meta = store.set("k", b"v3".to_vec()).unwrap();

        assert_eq!(meta.version, 3);
    }

    #[test]
    fn new_key_in_transaction_starts_at_one() {
        let mut store = new_store();
        store.begin();

        let meta = store.set("k", b"v".to_vec()).unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn write_after_transactional_delete_restarts_at_one() {
        let mut store = new_store();
        store.set("k", b"v1".to_vec()).unwrap();
        store.set("k", b"v2".to_vec()).unwrap();
        store.begin();
        store.delete("k").unwrap();
        store.begin();

        let meta = store.set("k", b"v".to_vec()).unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn rollback_restores_outer_version() {
        let mut store = new_store();
        store.set("k", b"v1".to_vec()).unwrap();
        store.begin();
        store.set("k", b"v2".to_vec()).unwrap();
        store.begin();
        store.set("k", b"v3".to_vec()).unwrap();

        store.rollback().unwrap();
        assert_eq!(version_of(&store, "k"), Some(2));

        let meta = store.set("k", b"again".to_vec()).unwrap();
        assert_eq!(meta.version, 3);
    }

    #[test]
    fn committed_version_carries_into_store() {
        let mut store = new_store();
        store.set("k", b"v1".to_vec()).unwrap();
        store.begin();
        store.set("k", b"v2".to_vec()).unwrap();
        store.commit().unwrap();

        let meta = store.set("k", b"v3".to_vec()).unwrap();

        assert_eq!(meta.version, 3);
    }
}

mod counts {
    use super::*;

    #[test]
    fn len_includes_uncommitted_new_keys() {
        let mut store = new_store();
        store.set("a", b"x".to_vec()).unwrap();
        store.begin();

        store.set("b", b"x".to_vec()).unwrap();

        assert_eq!(store.len(), 2);
    }

    #[test]
    fn len_does_not_double_count_overwritten_keys() {
        let mut store = new_store();
        store.set("a", b"x".to_vec()).unwrap();
        store.begin();
        store.set("a", b"y".to_vec()).unwrap();
        store.begin();

        store.set("a", b"z".to_vec()).unwrap();

        assert_eq!(store.len(), 1);
    }

    #[test]
    fn len_excludes_keys_deleted_in_transaction() {
        let mut store = new_store();
        store.set("a", b"x".to_vec()).unwrap();
        store.set("b", b"x".to_vec()).unwrap();
        store.begin();

        store.delete("a").unwrap();

        assert_eq!(store.len(), 1);
    }

    #[test]
    fn len_follows_rollback_and_commit() {
        let mut store = new_store();
        store.set("a", b"x".to_vec()).unwrap();
        store.begin();
        store.set("b", b"x".to_vec()).unwrap();
        store.begin();
        store.set("c", b"x".to_vec()).unwrap();
        assert_eq!(store.len(), 3);

        store.rollback().unwrap();
        assert_eq!(store.len(), 2);

        store.commit().unwrap();
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn is_empty_when_transaction_deletes_every_key() {
        let mut store = new_store();
        store.set("a", b"x".to_vec()).unwrap();
        store.begin();

        store.delete("a").unwrap();

        assert!(store.is_empty());

        store.rollback().unwrap();

        assert!(!store.is_empty());
    }

    #[test]
    fn is_not_empty_when_transaction_writes_to_empty_store() {
        let mut store = new_store();
        store.begin();
        assert!(store.is_empty());

        store.set("a", b"x".to_vec()).unwrap();

        assert!(!store.is_empty());
    }

    #[test]
    fn len_excludes_expired_transactional_writes() {
        let mut store = new_store();
        store.set("a", b"x".to_vec()).unwrap();
        store.begin();
        store
            .set_with("b", b"x".to_vec(), WriteOptions::default().ttl_ms(10))
            .unwrap();
        assert_eq!(store.len(), 2);

        store.clock().advance(10);

        assert_eq!(store.len(), 1);
    }
}
