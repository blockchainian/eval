use p2_kv_store::{KvError, ManualClock, Store, WriteOptions};

mod depth {
    use super::*;

    #[test]
    fn starts_at_zero() {
        let store = Store::with_clock(ManualClock::new(0));

        assert_eq!(store.depth(), 0);
    }

    #[test]
    fn increments_on_each_begin() {
        let mut store = Store::with_clock(ManualClock::new(0));

        store.begin();
        assert_eq!(store.depth(), 1);

        store.begin();
        assert_eq!(store.depth(), 2);

        store.begin();
        assert_eq!(store.depth(), 3);
    }

    #[test]
    fn decrements_on_commit_and_rollback() {
        let mut store = Store::with_clock(ManualClock::new(0));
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
        let mut store = Store::with_clock(ManualClock::new(0));

        assert!(store.commit().is_err());
        assert!(store.rollback().is_err());

        assert_eq!(store.depth(), 0);
    }
}

mod no_active_transaction {
    use super::*;

    #[test]
    fn rejects_commit_without_transaction() {
        let mut store = Store::with_clock(ManualClock::new(0));

        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn rejects_rollback_without_transaction() {
        let mut store = Store::with_clock(ManualClock::new(0));

        assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn rejects_commit_after_all_transactions_close() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.begin();
        store.begin();
        store.commit().unwrap();
        store.rollback().unwrap();

        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn leaves_store_unchanged_on_failed_commit_or_rollback() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v").unwrap();

        assert!(store.commit().is_err());
        assert!(store.rollback().is_err());

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"v".to_vec());
        assert_eq!(entry.version, 1);
        assert_eq!(store.len(), 1);
    }
}

mod single_level {
    use super::*;

    #[test]
    fn reads_own_writes() {
        let mut store = Store::with_clock(ManualClock::new(0));

        store.begin();
        store.set("k", "v").unwrap();

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"v".to_vec());
        assert_eq!(entry.version, 1);
    }

    #[test]
    fn reads_committed_entries_not_touched_by_transaction() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "stored").unwrap();

        store.begin();

        assert_eq!(store.get("k").unwrap().unwrap().value, b"stored".to_vec());
    }

    #[test]
    fn hides_store_entry_after_delete() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v").unwrap();

        store.begin();
        assert!(store.delete("k").unwrap());

        assert_eq!(store.get("k").unwrap(), None);
        assert!(!store.delete("k").unwrap());
    }

    #[test]
    fn persists_changes_on_commit() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("old", "1").unwrap();

        store.begin();
        store.set("new", "2").unwrap();
        store.delete("old").unwrap();
        store.commit().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(store.get("new").unwrap().unwrap().value, b"2".to_vec());
        assert_eq!(store.get("old").unwrap(), None);
    }

    #[test]
    fn discards_changes_on_rollback() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("kept", "1").unwrap();

        store.begin();
        store.set("kept", "changed").unwrap();
        store.set("new", "2").unwrap();
        store.rollback().unwrap();

        let entry = store.get("kept").unwrap().unwrap();
        assert_eq!(store.depth(), 0);
        assert_eq!(entry.value, b"1".to_vec());
        assert_eq!(entry.version, 1);
        assert_eq!(store.get("new").unwrap(), None);
    }

    #[test]
    fn restores_deleted_entry_on_rollback() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v").unwrap();

        store.begin();
        store.delete("k").unwrap();
        store.rollback().unwrap();

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"v".to_vec());
        assert_eq!(entry.version, 1);
    }

    #[test]
    fn evaluates_conditional_writes_against_transaction_view() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v").unwrap();

        store.begin();
        store.delete("k").unwrap();

        let absent = store.set_with("k", "again", WriteOptions::new().if_present());
        let created = store
            .set_with("k", "again", WriteOptions::new().if_absent())
            .unwrap();

        assert_eq!(
            absent,
            Err(KvError::KeyNotFound {
                key: "k".to_string()
            })
        );
        assert_eq!(created.version, 1);
    }
}

mod nested {
    use super::*;

    #[test]
    fn reads_own_writes_at_every_level() {
        let mut store = Store::with_clock(ManualClock::new(0));

        store.begin();
        store.set("outer", "1").unwrap();
        store.begin();
        store.set("middle", "2").unwrap();
        store.begin();
        store.set("inner", "3").unwrap();

        assert_eq!(store.get("outer").unwrap().unwrap().value, b"1".to_vec());
        assert_eq!(store.get("middle").unwrap().unwrap().value, b"2".to_vec());
        assert_eq!(store.get("inner").unwrap().unwrap().value, b"3".to_vec());
    }

    #[test]
    fn shows_inner_overwrite_over_outer_value() {
        let mut store = Store::with_clock(ManualClock::new(0));

        store.begin();
        store.set("k", "outer").unwrap();
        store.begin();
        store.set("k", "inner").unwrap();

        assert_eq!(store.get("k").unwrap().unwrap().value, b"inner".to_vec());
    }

    #[test]
    fn hides_outer_transaction_entry_after_inner_delete() {
        let mut store = Store::with_clock(ManualClock::new(0));

        store.begin();
        store.set("k", "outer").unwrap();
        store.begin();
        assert!(store.delete("k").unwrap());

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn hides_store_entry_after_deepest_delete() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "stored").unwrap();

        store.begin();
        store.begin();
        store.begin();
        assert!(store.delete("k").unwrap());

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn restores_outer_entry_after_rolling_back_inner_delete() {
        let mut store = Store::with_clock(ManualClock::new(0));

        store.begin();
        store.set("k", "outer").unwrap();
        store.begin();
        store.delete("k").unwrap();
        store.rollback().unwrap();

        assert_eq!(store.get("k").unwrap().unwrap().value, b"outer".to_vec());
    }

    #[test]
    fn leaves_nothing_after_inner_commit_and_outer_rollback() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("stored", "orig").unwrap();

        store.begin();
        store.set("outer", "1").unwrap();
        store.begin();
        store.set("inner", "2").unwrap();
        store.set("stored", "changed").unwrap();
        store.commit().unwrap();
        store.rollback().unwrap();

        let entry = store.get("stored").unwrap().unwrap();
        assert_eq!(store.depth(), 0);
        assert_eq!(store.get("outer").unwrap(), None);
        assert_eq!(store.get("inner").unwrap(), None);
        assert_eq!(entry.value, b"orig".to_vec());
        assert_eq!(entry.version, 1);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn leaves_nothing_after_two_inner_commits_and_outermost_rollback() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("stored", "orig").unwrap();

        store.begin();
        store.begin();
        store.set("middle", "1").unwrap();
        store.begin();
        store.set("inner", "2").unwrap();
        store.delete("stored").unwrap();
        store.commit().unwrap();
        store.commit().unwrap();
        store.rollback().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(store.get("middle").unwrap(), None);
        assert_eq!(store.get("inner").unwrap(), None);
        assert_eq!(
            store.get("stored").unwrap().unwrap().value,
            b"orig".to_vec()
        );
    }

    #[test]
    fn keeps_only_outer_changes_after_inner_rollback_and_outer_commit() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("shared", "orig").unwrap();

        store.begin();
        store.set("outer", "1").unwrap();
        store.set("shared", "outer").unwrap();
        store.begin();
        store.set("inner", "2").unwrap();
        store.set("shared", "inner").unwrap();
        store.delete("outer").unwrap();
        store.rollback().unwrap();
        store.commit().unwrap();

        let shared = store.get("shared").unwrap().unwrap();
        assert_eq!(store.depth(), 0);
        assert_eq!(store.get("outer").unwrap().unwrap().value, b"1".to_vec());
        assert_eq!(store.get("inner").unwrap(), None);
        assert_eq!(shared.value, b"outer".to_vec());
        assert_eq!(shared.version, 2);
    }

    #[test]
    fn keeps_outer_and_middle_changes_after_innermost_rollback() {
        let mut store = Store::with_clock(ManualClock::new(0));

        store.begin();
        store.set("outer", "1").unwrap();
        store.begin();
        store.set("middle", "2").unwrap();
        store.begin();
        store.set("inner", "3").unwrap();
        store.rollback().unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.get("outer").unwrap().unwrap().value, b"1".to_vec());
        assert_eq!(store.get("middle").unwrap().unwrap().value, b"2".to_vec());
        assert_eq!(store.get("inner").unwrap(), None);
    }

    #[test]
    fn persists_everything_after_full_commit() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("doomed", "x").unwrap();

        store.begin();
        store.set("outer", "1").unwrap();
        store.begin();
        store.set("middle", "2").unwrap();
        store.begin();
        store.set("inner", "3").unwrap();
        store.delete("doomed").unwrap();
        store.commit().unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(store.get("outer").unwrap().unwrap().value, b"1".to_vec());
        assert_eq!(store.get("middle").unwrap().unwrap().value, b"2".to_vec());
        assert_eq!(store.get("inner").unwrap().unwrap().value, b"3".to_vec());
        assert_eq!(store.get("doomed").unwrap(), None);
        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn survives_later_transaction_rollback_after_full_commit() {
        let mut store = Store::with_clock(ManualClock::new(0));

        store.begin();
        store.begin();
        store.set("k", "committed").unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        store.begin();
        store.set("k", "temporary").unwrap();
        store.rollback().unwrap();

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"committed".to_vec());
        assert_eq!(entry.version, 1);
    }

    #[test]
    fn merges_inner_commit_into_parent_only() {
        let mut store = Store::with_clock(ManualClock::new(0));

        store.begin();
        store.begin();
        store.set("k", "inner").unwrap();
        store.commit().unwrap();

        assert_eq!(store.depth(), 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"inner".to_vec());

        store.rollback().unwrap();

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn merges_inner_delete_into_parent_only() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "stored").unwrap();

        store.begin();
        store.begin();
        store.delete("k").unwrap();
        store.commit().unwrap();

        assert_eq!(store.depth(), 1);
        assert_eq!(store.get("k").unwrap(), None);

        store.rollback().unwrap();

        assert_eq!(store.get("k").unwrap().unwrap().value, b"stored".to_vec());
    }

    #[test]
    fn lets_parent_overwrite_committed_inner_write() {
        let mut store = Store::with_clock(ManualClock::new(0));

        store.begin();
        store.begin();
        store.set("k", "inner").unwrap();
        store.commit().unwrap();
        store.set("k", "outer").unwrap();
        store.commit().unwrap();

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"outer".to_vec());
        assert_eq!(entry.version, 2);
    }
}

mod versions {
    use super::*;

    #[test]
    fn increments_version_when_overwriting_store_key() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();

        store.begin();
        let meta = store.set("k", "v2").unwrap();

        assert_eq!(meta.version, 2);
        assert_eq!(store.get("k").unwrap().unwrap().version, 2);
    }

    #[test]
    fn increments_version_across_nested_overwrites() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "store").unwrap();

        store.begin();
        let outer = store.set("k", "outer").unwrap();
        store.begin();
        let middle = store.set("k", "middle").unwrap();
        store.begin();
        let inner = store.set("k", "inner").unwrap();

        assert_eq!(outer.version, 2);
        assert_eq!(middle.version, 3);
        assert_eq!(inner.version, 4);
    }

    #[test]
    fn keeps_incremented_version_after_commit() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();

        store.begin();
        store.set("k", "v2").unwrap();
        store.begin();
        store.set("k", "v3").unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.get("k").unwrap().unwrap().version, 3);
        assert_eq!(store.set("k", "v4").unwrap().version, 4);
    }

    #[test]
    fn restores_version_after_rollback() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();

        store.begin();
        store.set("k", "v2").unwrap();
        store.set("k", "v3").unwrap();
        store.rollback().unwrap();

        assert_eq!(store.get("k").unwrap().unwrap().version, 1);
        assert_eq!(store.set("k", "v2").unwrap().version, 2);
    }

    #[test]
    fn resets_version_when_recreating_deleted_key() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();

        store.begin();
        store.delete("k").unwrap();
        let meta = store.set("k", "fresh").unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(store.get("k").unwrap().unwrap().version, 1);
    }

    #[test]
    fn resets_version_when_recreating_key_deleted_in_outer_transaction() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();

        store.begin();
        store.delete("k").unwrap();
        store.begin();
        let meta = store.set("k", "fresh").unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(store.get("k").unwrap().unwrap().version, 1);
    }

    #[test]
    fn checks_expected_version_against_transaction_view() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();

        store.begin();
        store.set("k", "v2").unwrap();

        let stale = store.set_with("k", "v3", WriteOptions::new().expect_version(1));
        let fresh = store
            .set_with("k", "v3", WriteOptions::new().expect_version(2))
            .unwrap();

        assert_eq!(
            stale,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert_eq!(fresh.version, 3);
    }
}

mod counts {
    use super::*;

    #[test]
    fn counts_uncommitted_writes() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "1").unwrap();

        store.begin();
        store.set("b", "2").unwrap();
        store.set("a", "overwrite").unwrap();

        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());
    }

    #[test]
    fn excludes_keys_deleted_in_transaction() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "1").unwrap();
        store.set("b", "2").unwrap();

        store.begin();
        store.delete("a").unwrap();

        assert_eq!(store.len(), 1);
    }

    #[test]
    fn reports_empty_when_transaction_deletes_everything() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "1").unwrap();

        store.begin();
        store.begin();
        store.delete("a").unwrap();

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn reports_non_empty_when_transaction_writes_into_empty_store() {
        let mut store = Store::with_clock(ManualClock::new(0));

        store.begin();
        store.set("a", "1").unwrap();

        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
    }

    #[test]
    fn follows_view_through_nested_commit_and_rollback() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "1").unwrap();

        store.begin();
        store.set("b", "2").unwrap();
        store.begin();
        store.set("c", "3").unwrap();
        store.begin();
        store.delete("a").unwrap();
        assert_eq!(store.len(), 2);

        store.rollback().unwrap();
        assert_eq!(store.len(), 3);

        store.commit().unwrap();
        assert_eq!(store.len(), 3);

        store.rollback().unwrap();
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
    }

    #[test]
    fn excludes_transactional_writes_that_expire() {
        let mut store = Store::with_clock(ManualClock::new(0));

        store.begin();
        store
            .set_with("k", "v", WriteOptions::new().ttl(10))
            .unwrap();
        assert_eq!(store.len(), 1);

        store.clock().advance(10);

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }
}
