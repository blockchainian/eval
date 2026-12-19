use p2_kv_store::{KvStore, StoreError, WriteOptions};

mod nesting {
    use super::*;

    #[test]
    fn reject_commit_and_rollback_without_a_transaction() {
        let mut store = KvStore::with_manual_time(0);

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.transaction_depth(), 0);
    }

    #[test]
    fn roll_back_a_single_transaction_and_restore_the_original_view() {
        let mut store = KvStore::with_manual_time(0);
        store.put("replace", b"original".to_vec()).unwrap();
        store.put("remove", vec![]).unwrap();
        let original = store.get("replace").unwrap().unwrap();

        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        store.put("replace", b"updated".to_vec()).unwrap();
        store.put("add", vec![]).unwrap();
        assert!(store.delete("remove").unwrap());

        let updated = store.get("replace").unwrap().unwrap();
        assert_eq!(updated.value, b"updated");
        assert_eq!(updated.version, 2);
        assert!(store.get("remove").unwrap().is_none());
        assert!(store.get("add").unwrap().is_some());

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("replace").unwrap().unwrap(), original);
        assert!(store.get("remove").unwrap().is_some());
        assert!(store.get("add").unwrap().is_none());
    }

    #[test]
    fn discard_committed_inner_changes_when_the_outer_scope_rolls_back() {
        let mut store = KvStore::with_manual_time(0);
        store.put("root", vec![1]).unwrap();

        store.begin();
        store.put("branch", vec![2]).unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("branch").unwrap().unwrap().value, vec![2]);
        assert!(store.delete("root").unwrap());
        store.put("branch", vec![3]).unwrap();
        store.put("leaf", vec![4]).unwrap();
        store.commit().unwrap();

        assert_eq!(store.transaction_depth(), 1);
        assert!(store.get("root").unwrap().is_none());
        let branch = store.get("branch").unwrap().unwrap();
        assert_eq!(branch.value, vec![3]);
        assert_eq!(branch.version, 2);
        assert!(store.get("leaf").unwrap().is_some());

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.len(), 1);
        assert_eq!(store.get("root").unwrap().unwrap().value, vec![1]);
    }

    #[test]
    fn restore_parent_changes_on_inner_rollback_and_persist_them_on_outer_commit() {
        let mut store = KvStore::with_manual_time(0);
        store.put("root", vec![1]).unwrap();

        store.begin();
        assert!(store.delete("root").unwrap());
        store.put("branch", vec![2]).unwrap();
        store.begin();
        assert!(store.get("root").unwrap().is_none());
        assert!(!store.delete("root").unwrap());
        assert_eq!(store.put("root", vec![3]).unwrap().version, 1);
        assert!(store.delete("branch").unwrap());
        store.rollback().unwrap();

        assert_eq!(store.transaction_depth(), 1);
        assert!(store.get("root").unwrap().is_none());
        assert_eq!(store.get("branch").unwrap().unwrap().value, vec![2]);
        store.commit().unwrap();

        assert_eq!(store.transaction_depth(), 0);
        assert!(store.get("root").unwrap().is_none());
        assert_eq!(store.get("branch").unwrap().unwrap().version, 1);
    }

    #[test]
    fn persist_changes_after_committing_all_three_scopes() {
        let mut store = KvStore::with_manual_time(0);
        store.put("remove", vec![]).unwrap();

        store.begin();
        store.put("first", vec![1]).unwrap();
        store.begin();
        assert!(store.delete("remove").unwrap());
        store.put("second", vec![2]).unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 3);
        assert!(store.get("remove").unwrap().is_none());
        assert_eq!(store.get("second").unwrap().unwrap().value, vec![2]);
        store.put("first", vec![3]).unwrap();
        store.put("third", vec![3]).unwrap();

        for depth in (0..3).rev() {
            store.commit().unwrap();
            assert_eq!(store.transaction_depth(), depth);
            assert!(store.get("remove").unwrap().is_none());
            let first = store.get("first").unwrap().unwrap();
            assert_eq!(first.value, vec![3]);
            assert_eq!(first.version, 2);
            assert_eq!(store.get("second").unwrap().unwrap().value, vec![2]);
            assert_eq!(store.get("third").unwrap().unwrap().value, vec![3]);
        }
    }

    #[test]
    fn handle_deep_nesting() {
        let mut store = KvStore::with_manual_time(0);
        let depth = 1024;

        for _ in 0..depth {
            store.begin();
        }
        assert_eq!(store.transaction_depth(), depth);
        store.put("key", vec![1]).unwrap();

        for _ in 0..depth {
            store.commit().unwrap();
        }
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![1]);
    }
}

mod visibility {
    use super::*;

    #[test]
    fn scan_visible_keys_in_order_before_applying_the_limit() {
        let mut store = KvStore::with_manual_time(10);
        for key in ["zed", "pre/é", "pre/c", "pre/b", "pre/a"] {
            store.put(key, vec![0]).unwrap();
        }
        store
            .put_with_options(
                "pre/0",
                vec![],
                WriteOptions {
                    ttl_ms: Some(1),
                    ..WriteOptions::default()
                },
            )
            .unwrap();

        store.begin();
        assert!(store.delete("pre/b").unwrap());
        store.put("pre/a", vec![1]).unwrap();
        store.begin();
        store.put("pre/a", vec![2]).unwrap();
        store.put("pre/aa", vec![2]).unwrap();

        let view = &store;
        view.set_time(11);
        let limited = view.scan_prefix("pre/", Some(2));
        assert_eq!(limited.len(), 2);
        assert_eq!(limited[0].key, "pre/a");
        assert_eq!(limited[0].value, vec![2]);
        assert_eq!(limited[0].version, 3);
        assert_eq!(limited[1].key, "pre/aa");
        assert!(view.scan_prefix("pre/", Some(0)).is_empty());
        assert!(view.scan_prefix("missing", None).is_empty());

        let all_keys: Vec<_> = view
            .scan_prefix("", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(all_keys, ["pre/a", "pre/aa", "pre/c", "pre/é", "zed"]);
        assert_eq!(view.len(), all_keys.len());
        assert!(!view.is_empty());
    }

    #[test]
    fn update_count_and_emptiness_as_the_visible_view_changes() {
        let mut store = KvStore::with_manual_time(10);
        store.put("key", vec![]).unwrap();

        store.begin();
        store.delete("key").unwrap();
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        store.begin();
        store.put("key", vec![]).unwrap();
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
        store.rollback().unwrap();
        assert!(store.is_empty());
        store.rollback().unwrap();
        assert_eq!(store.len(), 1);
    }
}

mod cleanup {
    use super::*;

    #[test]
    fn remove_only_expired_writes_in_the_active_scope_and_keep_outer_values_hidden() {
        let mut store = KvStore::with_manual_time(10);
        store.put("hidden", vec![1]).unwrap();
        let expiring = || WriteOptions {
            ttl_ms: Some(2),
            ..WriteOptions::default()
        };
        store
            .put_with_options("base-expiring", vec![], expiring())
            .unwrap();

        store.begin();
        store.put("hidden", vec![2]).unwrap();
        store
            .put_with_options("outer-expiring", vec![], expiring())
            .unwrap();
        store.begin();
        store
            .put_with_options("hidden", vec![3], expiring())
            .unwrap();

        store.set_time(12);
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.cleanup_expired(), 0);
        assert!(store.get("hidden").unwrap().is_none());
        assert_eq!(store.len(), 0);

        store.rollback().unwrap();
        assert_eq!(store.get("hidden").unwrap().unwrap().value, vec![2]);
        assert_eq!(store.cleanup_expired(), 1);
        store.commit().unwrap();
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.cleanup_expired(), 0);

        store.set_time(10);
        assert!(store.get("outer-expiring").unwrap().is_none());
        assert!(store.get("base-expiring").unwrap().is_none());
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn preserve_the_cleanup_shadow_across_commits() {
        let mut store = KvStore::with_manual_time(5);
        store.put("key", vec![1]).unwrap();

        store.begin();
        store.begin();
        store
            .put_with_options(
                "key",
                vec![2],
                WriteOptions {
                    ttl_ms: Some(0),
                    ..WriteOptions::default()
                },
            )
            .unwrap();
        assert!(store.get("key").unwrap().is_none());
        assert!(!store.delete("key").unwrap());
        assert_eq!(store.cleanup_expired(), 1);
        store.commit().unwrap();
        assert!(store.get("key").unwrap().is_none());
        assert_eq!(store.cleanup_expired(), 0);
        store.commit().unwrap();

        assert!(store.get("key").unwrap().is_none());
        assert_eq!(store.put("key", vec![3]).unwrap().version, 1);
    }
}
