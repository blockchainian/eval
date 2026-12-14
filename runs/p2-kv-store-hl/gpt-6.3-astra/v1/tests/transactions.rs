use p2_kv_store::*;

mod nesting {
    use super::*;

    #[test]
    fn reject_commit_and_rollback_without_a_transaction() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.transaction_depth(), 0);
    }

    #[test]
    fn restore_the_original_entry_after_rollback() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        let original = store.put("k", vec![1]).unwrap();

        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        let updated = store.put("k", vec![2]).unwrap();
        assert_eq!(updated.version, 2);
        assert_eq!(store.get("k").unwrap(), Some(updated));
        assert!(store.delete_if_version("k", 2).unwrap());
        assert!(store.is_empty());
        assert_eq!(store.put("k", vec![3]).unwrap().version, 1);

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("k").unwrap(), Some(original));
    }

    #[test]
    fn discard_committed_child_changes_on_parent_rollback() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        let original = store.put("a", vec![1]).unwrap();

        store.begin();
        let parent = store.put("a", vec![2]).unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("a").unwrap(), Some(parent));
        assert!(store.delete("a").unwrap());
        let child = store.put("b", vec![3]).unwrap();

        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("a").unwrap(), None);
        assert_eq!(store.get("b").unwrap(), Some(child));

        store.rollback().unwrap();
        assert_eq!(store.scan_prefix("", None), vec![original]);
    }

    #[test]
    fn preserve_parent_deletes_after_child_rollback_and_parent_commit() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        store.put("a", vec![1]).unwrap();

        store.begin();
        assert!(store.delete("a").unwrap());
        let parent = store.put("b", vec![2]).unwrap();
        store.begin();
        assert_eq!(store.get("a").unwrap(), None);
        assert!(!store.delete("a").unwrap());
        assert_eq!(store.put("a", vec![3]).unwrap().version, 1);
        assert!(store.delete("b").unwrap());

        store.rollback().unwrap();
        assert_eq!(store.scan_prefix("", None), vec![parent.clone()]);
        store.commit().unwrap();
        assert_eq!(store.scan_prefix("", None), vec![parent]);
    }

    #[test]
    fn propagate_changes_through_three_commits() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        store.put("a", vec![1]).unwrap();

        store.begin();
        store.put("b", vec![2]).unwrap();
        store.begin();
        store.put("b", vec![3]).unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 3);
        assert!(store.delete("a").unwrap());
        let latest = store.put("b", vec![4]).unwrap();
        assert_eq!(latest.version, 3);

        for depth in (0..3).rev() {
            store.commit().unwrap();
            assert_eq!(store.transaction_depth(), depth);
            assert_eq!(store.len(), 1);
            assert_eq!(store.get("a").unwrap(), None);
            assert_eq!(store.get("b").unwrap().as_ref(), Some(&latest));
        }
    }
}

mod visibility {
    use super::*;

    #[test]
    fn apply_scan_limits_after_resolving_shadowed_and_expired_entries() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        let last = store.put("x猫", vec![1]).unwrap();
        store.put("xa", vec![2]).unwrap();
        store.put("xb", vec![3]).unwrap();
        store.put("xc", vec![4]).unwrap();
        let first = store.put("a", vec![5]).unwrap();

        store.begin();
        assert!(store.delete("xa").unwrap());
        store
            .put_with_options(
                "xb",
                vec![6],
                WriteOptions {
                    ttl_ms: Some(1),
                    ..Default::default()
                },
            )
            .unwrap();
        store.put("xc", vec![7]).unwrap();
        store.begin();
        let latest = store.put("xc", vec![8]).unwrap();
        let added = store.put("x", vec![9]).unwrap();
        store.clock().advance_ms(1);

        let view = &store;
        assert_eq!(view.len(), 4);
        assert!(!view.is_empty());
        assert!(view.scan_prefix("x", Some(0)).is_empty());
        assert!(view.scan_prefix("y", None).is_empty());
        assert_eq!(
            view.scan_prefix("x", Some(2)),
            vec![added.clone(), latest.clone()]
        );
        assert_eq!(
            view.scan_prefix("x", Some(10)),
            vec![added.clone(), latest.clone(), last.clone()]
        );
        assert_eq!(view.scan_prefix("", None), vec![first, added, latest, last]);
    }

    #[test]
    fn purge_only_the_current_layer_and_keep_older_values_hidden() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        let original = store.put("k", vec![1]).unwrap();

        store.begin();
        store
            .put_with_options(
                "k",
                vec![2],
                WriteOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store.begin();
        store.clock().advance_ms(10);
        assert_eq!(store.purge_expired(), 0);
        assert!(store.is_empty());
        store.rollback().unwrap();

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        store.clock().set_ms(100);
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.scan_prefix("", None).is_empty());
        store.rollback().unwrap();
        assert_eq!(store.get("k").unwrap(), Some(original));
    }

    #[test]
    fn commit_a_purged_overwrite_as_a_delete() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        store.put("k", vec![1]).unwrap();
        store.begin();
        store.put("k", vec![2]).unwrap();
        store.begin();
        store
            .put_with_options(
                "k",
                vec![3],
                WriteOptions {
                    ttl_ms: Some(0),
                    ..Default::default()
                },
            )
            .unwrap();

        assert_eq!(store.purge_expired(), 1);
        store.commit().unwrap();
        assert!(store.is_empty());
        store.commit().unwrap();
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.purge_expired(), 0);
    }
}
