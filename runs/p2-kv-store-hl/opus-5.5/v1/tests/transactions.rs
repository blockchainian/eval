use p2_kv_store::{KvError, KvStore, ManualClock, WriteOptions};

fn new_store() -> (KvStore<ManualClock>, ManualClock) {
    let clock = ManualClock::new(1_000);

    (KvStore::with_clock(clock.clone()), clock)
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
    fn is_zero_without_transaction() {
        let (store, _) = new_store();

        assert_eq!(store.depth(), 0);
    }

    #[test]
    fn tracks_begin_commit_and_rollback() {
        let (mut store, _) = new_store();

        store.begin();
        assert_eq!(store.depth(), 1);

        store.begin();
        store.begin();
        assert_eq!(store.depth(), 3);

        store.commit().unwrap();
        assert_eq!(store.depth(), 2);

        store.rollback().unwrap();
        assert_eq!(store.depth(), 1);

        store.commit().unwrap();
        assert_eq!(store.depth(), 0);
    }

    #[test]
    fn commit_without_transaction_fails() {
        let (mut store, _) = new_store();

        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.depth(), 0);
    }

    #[test]
    fn rollback_without_transaction_fails() {
        let (mut store, _) = new_store();

        assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.depth(), 0);
    }

    #[test]
    fn commit_and_rollback_fail_after_all_transactions_close() {
        let (mut store, _) = new_store();
        store.set("k", "v").unwrap();
        store.begin();
        store.commit().unwrap();

        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"v"[..]));
    }
}

mod single_level {
    use super::*;

    #[test]
    fn reads_own_writes() {
        let (mut store, _) = new_store();
        store.begin();

        store.set("k", "tx").unwrap();

        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"tx"[..]));
    }

    #[test]
    fn delete_shadows_committed_value() {
        let (mut store, _) = new_store();
        store.set("k", "base").unwrap();
        store.begin();

        assert!(store.delete("k").unwrap());

        assert_eq!(store.get("k").unwrap(), None);
        assert!(!store.delete("k").unwrap());
    }

    #[test]
    fn len_and_is_empty_reflect_transaction_view() {
        let (mut store, _) = new_store();
        store.set("a", "v").unwrap();
        store.begin();

        store.set("b", "v").unwrap();
        store.set("a", "v2").unwrap();
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        store.delete("a").unwrap();
        store.delete("b").unwrap();
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());

        store.rollback().unwrap();
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
    }

    #[test]
    fn commit_makes_changes_permanent() {
        let (mut store, _) = new_store();
        store.set("kept", "base").unwrap();
        store.set("removed", "base").unwrap();
        store.begin();
        store.set("kept", "tx").unwrap();
        store.set("added", "tx").unwrap();
        store.delete("removed").unwrap();

        store.commit().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(value_of(&store, "kept").as_deref(), Some(&b"tx"[..]));
        assert_eq!(version_of(&store, "kept"), Some(2));
        assert_eq!(value_of(&store, "added").as_deref(), Some(&b"tx"[..]));
        assert_eq!(store.get("removed").unwrap(), None);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn rollback_restores_original_value_and_version() {
        let (mut store, _) = new_store();
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();
        store.set("gone", "base").unwrap();
        store.begin();
        store.set("k", "tx").unwrap();
        store.delete("gone").unwrap();
        store.set("added", "tx").unwrap();

        store.rollback().unwrap();

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"v2");
        assert_eq!(entry.version, 2);
        assert_eq!(value_of(&store, "gone").as_deref(), Some(&b"base"[..]));
        assert_eq!(store.get("added").unwrap(), None);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn rollback_restores_original_ttl() {
        let (mut store, clock) = new_store();
        store
            .set_with("k", "base", WriteOptions::default().ttl(100))
            .unwrap();
        store.begin();
        store.set("k", "tx").unwrap();
        store.rollback().unwrap();

        assert_eq!(store.get("k").unwrap().unwrap().expires_at, Some(1_100));

        clock.advance(100);

        assert_eq!(store.get("k").unwrap(), None);
    }
}

mod versions {
    use super::*;

    #[test]
    fn overwriting_outer_value_increments_version() {
        let (mut store, _) = new_store();
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();
        store.begin();

        let meta = store.set("k", "tx").unwrap();

        assert_eq!(meta.version, 3);
        assert_eq!(version_of(&store, "k"), Some(3));
    }

    #[test]
    fn repeated_overwrites_in_transaction_keep_incrementing() {
        let (mut store, _) = new_store();
        store.set("k", "v1").unwrap();
        store.begin();

        assert_eq!(store.set("k", "a").unwrap().version, 2);
        assert_eq!(store.set("k", "b").unwrap().version, 3);
    }

    #[test]
    fn delete_then_write_in_transaction_restarts_at_one() {
        let (mut store, _) = new_store();
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();
        store.begin();
        store.delete("k").unwrap();

        let meta = store.set("k", "fresh").unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(version_of(&store, "k"), Some(1));
    }

    #[test]
    fn rollback_restores_version() {
        let (mut store, _) = new_store();
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();
        store.begin();
        store.set("k", "a").unwrap();
        store.set("k", "b").unwrap();
        assert_eq!(version_of(&store, "k"), Some(4));

        store.rollback().unwrap();

        assert_eq!(version_of(&store, "k"), Some(2));
        assert_eq!(store.set("k", "after").unwrap().version, 3);
    }

    #[test]
    fn commit_keeps_transaction_version() {
        let (mut store, _) = new_store();
        store.set("k", "v1").unwrap();
        store.begin();
        store.set("k", "a").unwrap();
        store.begin();
        store.set("k", "b").unwrap();

        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(version_of(&store, "k"), Some(3));
    }

    #[test]
    fn inner_rollback_restores_outer_transaction_version() {
        let (mut store, _) = new_store();
        store.set("k", "v1").unwrap();
        store.begin();
        store.set("k", "outer").unwrap();
        store.begin();
        store.set("k", "inner").unwrap();
        assert_eq!(version_of(&store, "k"), Some(3));

        store.rollback().unwrap();

        assert_eq!(version_of(&store, "k"), Some(2));
        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"outer"[..]));
    }
}

mod nested {
    use super::*;

    #[test]
    fn inner_sees_outer_uncommitted_writes() {
        let (mut store, _) = new_store();
        store.set("base", "b").unwrap();
        store.begin();
        store.set("outer", "o").unwrap();
        store.begin();
        store.set("middle", "m").unwrap();
        store.begin();

        assert_eq!(store.depth(), 3);
        assert_eq!(value_of(&store, "base").as_deref(), Some(&b"b"[..]));
        assert_eq!(value_of(&store, "outer").as_deref(), Some(&b"o"[..]));
        assert_eq!(value_of(&store, "middle").as_deref(), Some(&b"m"[..]));
        assert_eq!(store.len(), 3);
    }

    #[test]
    fn inner_delete_shadows_outer_and_base() {
        let (mut store, _) = new_store();
        store.set("base", "b").unwrap();
        store.begin();
        store.set("outer", "o").unwrap();
        store.begin();

        assert!(store.delete("base").unwrap());
        assert!(store.delete("outer").unwrap());

        assert_eq!(store.get("base").unwrap(), None);
        assert_eq!(store.get("outer").unwrap(), None);
        assert!(store.is_empty());

        store.rollback().unwrap();
        assert_eq!(value_of(&store, "base").as_deref(), Some(&b"b"[..]));
        assert_eq!(value_of(&store, "outer").as_deref(), Some(&b"o"[..]));
    }

    #[test]
    fn deepest_delete_shadows_all_three_levels() {
        let (mut store, _) = new_store();
        store.set("k", "base").unwrap();
        store.begin();
        store.set("k", "outer").unwrap();
        store.begin();
        store.set("k", "middle").unwrap();
        store.begin();

        assert!(store.delete("k").unwrap());

        assert_eq!(store.get("k").unwrap(), None);

        store.rollback().unwrap();
        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"middle"[..]));
    }

    #[test]
    fn inner_commit_then_outer_rollback_discards_everything() {
        let (mut store, _) = new_store();
        store.set("k", "base").unwrap();
        store.set("doomed", "base").unwrap();
        store.begin();
        store.set("outer", "o").unwrap();
        store.begin();
        store.set("k", "inner").unwrap();
        store.set("inner", "i").unwrap();
        store.delete("doomed").unwrap();

        store.commit().unwrap();
        store.rollback().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"base"[..]));
        assert_eq!(version_of(&store, "k"), Some(1));
        assert_eq!(value_of(&store, "doomed").as_deref(), Some(&b"base"[..]));
        assert_eq!(store.get("outer").unwrap(), None);
        assert_eq!(store.get("inner").unwrap(), None);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn inner_rollback_then_outer_commit_keeps_only_outer_changes() {
        let (mut store, _) = new_store();
        store.set("k", "base").unwrap();
        store.set("kept", "base").unwrap();
        store.begin();
        store.set("k", "outer").unwrap();
        store.set("outer", "o").unwrap();
        store.begin();
        store.set("k", "inner").unwrap();
        store.set("inner", "i").unwrap();
        store.delete("kept").unwrap();

        store.rollback().unwrap();
        store.commit().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"outer"[..]));
        assert_eq!(version_of(&store, "k"), Some(2));
        assert_eq!(value_of(&store, "outer").as_deref(), Some(&b"o"[..]));
        assert_eq!(value_of(&store, "kept").as_deref(), Some(&b"base"[..]));
        assert_eq!(store.get("inner").unwrap(), None);
    }

    #[test]
    fn three_level_commit_makes_everything_permanent() {
        let (mut store, _) = new_store();
        store.set("k", "base").unwrap();
        store.set("doomed", "base").unwrap();
        store.begin();
        store.set("one", "1").unwrap();
        store.begin();
        store.set("two", "2").unwrap();
        store.set("k", "middle").unwrap();
        store.begin();
        store.set("three", "3").unwrap();
        store.set("k", "inner").unwrap();
        store.delete("doomed").unwrap();

        store.commit().unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(value_of(&store, "one").as_deref(), Some(&b"1"[..]));
        assert_eq!(value_of(&store, "two").as_deref(), Some(&b"2"[..]));
        assert_eq!(value_of(&store, "three").as_deref(), Some(&b"3"[..]));
        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"inner"[..]));
        assert_eq!(version_of(&store, "k"), Some(3));
        assert_eq!(store.get("doomed").unwrap(), None);
        assert_eq!(store.len(), 4);
        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn inner_commit_merges_only_into_parent() {
        let (mut store, _) = new_store();
        store.set("k", "base").unwrap();
        store.begin();
        store.begin();
        store.set("k", "inner").unwrap();
        store.set("new", "n").unwrap();

        store.commit().unwrap();

        assert_eq!(store.depth(), 1);
        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"inner"[..]));
        assert_eq!(value_of(&store, "new").as_deref(), Some(&b"n"[..]));

        store.rollback().unwrap();

        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"base"[..]));
        assert_eq!(store.get("new").unwrap(), None);
    }

    #[test]
    fn three_level_middle_commit_stays_inside_outermost() {
        let (mut store, _) = new_store();
        store.begin();
        store.set("outer", "o").unwrap();
        store.begin();
        store.set("middle", "m").unwrap();
        store.begin();
        store.set("inner", "i").unwrap();

        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.depth(), 1);
        assert_eq!(store.len(), 3);

        store.rollback().unwrap();

        assert!(store.is_empty());
    }

    #[test]
    fn parent_rollback_discards_committed_child() {
        let (mut store, _) = new_store();
        store.begin();
        store.begin();
        store.set("a", "a").unwrap();
        store.begin();
        store.set("b", "b").unwrap();

        store.commit().unwrap();
        store.rollback().unwrap();
        store.commit().unwrap();

        assert_eq!(store.depth(), 0);
        assert!(store.is_empty());
    }
}

mod conditional_ops {
    use super::*;

    #[test]
    fn if_absent_sees_transaction_write() {
        let (mut store, _) = new_store();
        store.begin();
        store.set("k", "tx").unwrap();

        let result = store.set_with("k", "again", WriteOptions::default().if_absent());

        assert_eq!(result, Err(KvError::KeyAlreadyExists { key: "k".into() }));
        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"tx"[..]));
    }

    #[test]
    fn if_absent_succeeds_after_transaction_delete() {
        let (mut store, _) = new_store();
        store.set("k", "base").unwrap();
        store.begin();
        store.delete("k").unwrap();

        let meta = store
            .set_with("k", "fresh", WriteOptions::default().if_absent())
            .unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn if_present_fails_after_transaction_delete() {
        let (mut store, _) = new_store();
        store.set("k", "base").unwrap();
        store.begin();
        store.delete("k").unwrap();

        let result = store.set_with("k", "v", WriteOptions::default().if_present());

        assert_eq!(result, Err(KvError::KeyNotFound { key: "k".into() }));
        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn if_present_sees_outer_transaction_write() {
        let (mut store, _) = new_store();
        store.begin();
        store.set("k", "outer").unwrap();
        store.begin();

        let meta = store
            .set_with("k", "inner", WriteOptions::default().if_present())
            .unwrap();

        assert_eq!(meta.version, 2);
    }

    #[test]
    fn expected_version_uses_transaction_version() {
        let (mut store, _) = new_store();
        store.set("k", "v1").unwrap();
        store.begin();
        store.set("k", "v2").unwrap();

        let stale = store.set_with("k", "x", WriteOptions::default().if_version(1));
        assert_eq!(
            stale,
            Err(KvError::VersionMismatch {
                key: "k".into(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"v2"[..]));

        let meta = store
            .set_with("k", "v3", WriteOptions::default().if_version(2))
            .unwrap();
        assert_eq!(meta.version, 3);
    }

    #[test]
    fn expected_version_fails_on_key_deleted_in_transaction() {
        let (mut store, _) = new_store();
        store.set("k", "v1").unwrap();
        store.begin();
        store.delete("k").unwrap();

        let result = store.set_with("k", "x", WriteOptions::default().if_version(1));

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "k".into(),
                expected: 1,
                actual: None,
            })
        );
    }

    #[test]
    fn delete_if_version_uses_transaction_version() {
        let (mut store, _) = new_store();
        store.set("k", "v1").unwrap();
        store.begin();
        store.set("k", "v2").unwrap();

        let stale = store.delete_if_version("k", 1);
        assert_eq!(
            stale,
            Err(KvError::VersionMismatch {
                key: "k".into(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"v2"[..]));

        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert_eq!(store.get("k").unwrap(), None);

        store.rollback().unwrap();
        assert_eq!(version_of(&store, "k"), Some(1));
    }

    #[test]
    fn delete_if_version_fails_on_key_deleted_in_outer_transaction() {
        let (mut store, _) = new_store();
        store.set("k", "v1").unwrap();
        store.begin();
        store.delete("k").unwrap();
        store.begin();

        let result = store.delete_if_version("k", 1);

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "k".into(),
                expected: 1,
                actual: None,
            })
        );
    }

    #[test]
    fn failed_conditional_write_in_transaction_leaves_view_unchanged() {
        let (mut store, _) = new_store();
        store.set("k", "base").unwrap();
        store.begin();
        store.set("k", "tx").unwrap();

        let result = store.set_with("k", "x", WriteOptions::default().if_absent().if_version(9));

        assert_eq!(result, Err(KvError::KeyAlreadyExists { key: "k".into() }));
        assert_eq!(value_of(&store, "k").as_deref(), Some(&b"tx"[..]));
        assert_eq!(version_of(&store, "k"), Some(2));
    }
}
