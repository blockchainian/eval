use p2_kv_store::*;

mod boundaries {
    use super::*;

    #[test]
    fn reject_commit_and_rollback_without_a_transaction() {
        let mut store = Store::with_clock(ManualClock::new(10));
        store.put("key", "initial").unwrap();

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.commit(), Err(Error::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(Error::NoActiveTransaction));
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().value, b"initial");
    }

    #[test]
    fn restore_the_original_entry_after_repeated_changes() {
        let mut store = Store::with_clock(ManualClock::new(10));
        store.put("key", "initial").unwrap();
        let original = store.get("key").unwrap().cloned();

        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.put("key", "updated").unwrap().version, 2);
        assert_eq!(store.get("key").unwrap().unwrap().value, b"updated");
        assert!(store.delete_if_version("key", 2).unwrap());
        assert!(store.is_empty());
        assert_eq!(store.put("key", "new").unwrap().version, 1);

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("key").unwrap(), original.as_ref());
    }
}

mod nesting {
    use super::*;

    #[test]
    fn roll_back_committed_child_changes_with_the_parent() {
        let mut store = Store::with_clock(ManualClock::new(10));
        store.put("a", "original").unwrap();
        store.put("b", "original").unwrap();
        let original = store.scan_prefix("", None);

        store.begin();
        store.put("a", "parent").unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"parent");
        assert_eq!(store.put("a", "child").unwrap().version, 3);
        assert!(store.delete("b").unwrap());
        store.put("c", "added").unwrap();

        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"child");
        assert_eq!(store.get("b").unwrap(), None);
        assert_eq!(store.get("c").unwrap().unwrap().value, b"added");

        store.rollback().unwrap();
        assert_eq!(store.scan_prefix("", None), original);
    }

    #[test]
    fn commit_parent_changes_after_child_rollback() {
        let mut store = Store::with_clock(ManualClock::new(10));
        store.put("a", "original").unwrap();
        store.begin();
        assert!(store.delete("a").unwrap());
        store.put("b", "parent").unwrap();

        store.begin();
        assert_eq!(store.get("a").unwrap(), None);
        assert!(!store.delete("a").unwrap());
        assert_eq!(store.put("a", "child").unwrap().version, 1);
        assert!(store.delete("b").unwrap());
        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("a").unwrap(), None);
        assert_eq!(store.get("b").unwrap().unwrap().value, b"parent");

        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.len(), 1);
        assert_eq!(store.get("a").unwrap(), None);
        assert_eq!(store.get("b").unwrap().unwrap().value, b"parent");
    }

    #[test]
    fn scan_each_visible_key_once_through_three_commits() {
        let mut store = Store::with_clock(ManualClock::new(10));
        store.put("other", "outside").unwrap();
        store.put("p/a", "deleted").unwrap();
        store.put("p/d", "initial").unwrap();
        store.put("p/f", "untouched").unwrap();

        store.begin();
        assert!(store.delete("p/a").unwrap());
        store.put("p/d", "outer").unwrap();
        store.begin();
        store.put("p/c", "middle").unwrap();
        store.begin();
        store.put("p/b", "inner").unwrap();
        store.put("p/d", "latest").unwrap();

        for depth in (0..=3).rev() {
            assert_eq!(store.transaction_depth(), depth);
            assert_eq!(store.len(), 5);
            assert!(!store.is_empty());
            assert_eq!(store.get("p/a").unwrap(), None);

            let entries = store.scan_prefix("p/", None);
            let keys: Vec<_> = entries.iter().map(|entry| entry.key.as_str()).collect();
            assert_eq!(keys, ["p/b", "p/c", "p/d", "p/f"]);
            assert_eq!(entries[2].value, b"latest");
            assert_eq!(entries[2].version, 3);
            assert_eq!(store.scan_prefix("p/", Some(2)), entries[..2]);

            if depth > 0 {
                store.commit().unwrap();
            }
        }
    }
}

mod expiration {
    use super::*;

    #[test]
    fn clean_only_local_entries_and_keep_outer_values_hidden() {
        let mut store = Store::with_clock(ManualClock::new(10));
        let expiring = || WriteOptions {
            ttl_ms: Some(5),
            ..Default::default()
        };
        store.put("key", "base").unwrap();
        store.put_with_options("base", "old", expiring()).unwrap();

        store.begin();
        store.put("key", "outer").unwrap();
        store.put_with_options("outer", "old", expiring()).unwrap();
        store.begin();
        store.put_with_options("key", "inner", expiring()).unwrap();
        store.clock().advance(5);

        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.cleanup_expired(), 0);
        assert_eq!(store.get("key").unwrap(), None);
        assert!(store.is_empty());

        store.commit().unwrap();
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.get("key").unwrap(), None);
        store.commit().unwrap();
        assert_eq!(store.cleanup_expired(), 1);
        assert!(store.is_empty());
    }

    #[test]
    fn restore_outer_value_on_rollback_after_cleanup() {
        let mut store = Store::with_clock(ManualClock::new(10));
        store.put("key", "base").unwrap();
        store.begin();
        let options = WriteOptions {
            ttl_ms: Some(0),
            ..Default::default()
        };
        store.put_with_options("key", "expired", options).unwrap();
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.get("key").unwrap(), None);

        store.rollback().unwrap();
        assert_eq!(store.get("key").unwrap().unwrap().value, b"base");
    }
}
