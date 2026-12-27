use p2_kv_store::*;

fn with_ttl(ms: u64) -> WriteOptions {
    WriteOptions {
        ttl_ms: Some(ms),
        ..Default::default()
    }
}

mod entries {
    use super::*;

    #[test]
    fn track_versions_per_key_and_reset_after_deletion() {
        let mut store = KvStore::new();
        assert!(store.is_empty());
        assert_eq!(store.get("a"), Ok(None));

        let first = store.put("a", vec![]).unwrap();
        assert_eq!(first.version, 1);
        assert_eq!(first.expires_at_ms, None);
        assert_eq!(store.put("b", vec![1]).unwrap().version, 1);
        assert_eq!(store.put("a", vec![0, 255]).unwrap().version, 2);
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());
        assert_eq!(
            store.get("a").unwrap(),
            Some(Entry {
                key: "a".into(),
                value: vec![0, 255],
                version: 2,
                expires_at_ms: None,
            })
        );

        assert_eq!(store.delete("a"), Ok(true));
        assert_eq!(store.delete("a"), Ok(false));
        assert_eq!(store.len(), 1);
        assert_eq!(store.put("a", vec![]).unwrap().version, 1);
    }

    #[test]
    fn reject_empty_keys_before_checking_conditions() {
        let mut store = KvStore::new();
        let options = WriteOptions {
            only_if_present: true,
            ..Default::default()
        };

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(store.put("", vec![]), Err(StoreError::EmptyKey));
        assert_eq!(
            store.put_with_options("", vec![], options),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn hide_entries_at_the_deadline_and_restart_versions() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        let meta = store.put_with_options("k", vec![1], with_ttl(5)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(105));

        let view = &store;
        view.clock().advance(4);
        let entry = view.get("k").unwrap().unwrap();
        assert_eq!(entry.expires_at_ms, Some(105));
        assert_eq!(view.len(), 1);

        view.clock().set(105);
        assert_eq!(view.get("k"), Ok(None));
        assert_eq!(view.len(), 0);
        assert!(view.is_empty());
        assert_eq!(store.put("k", vec![2]).unwrap().version, 1);
    }

    #[test]
    fn remove_only_expired_entries_including_zero_ttl() {
        let mut store = KvStore::with_clock(ManualClock::new(10));
        store.put_with_options("a", vec![], with_ttl(0)).unwrap();
        store.put_with_options("b", vec![], with_ttl(1)).unwrap();
        store.put_with_options("c", vec![], with_ttl(2)).unwrap();
        assert_eq!(store.get("a"), Ok(None));

        store.clock().advance(1);
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 1);
        store.clock().set(10);
        assert_eq!(store.get("b"), Ok(None));
    }

    #[test]
    fn saturate_both_clock_and_deadline() {
        let mut store = KvStore::with_clock(ManualClock::new(u64::MAX - 1));
        let meta = store.put_with_options("k", vec![], with_ttl(2)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert_eq!(store.len(), 1);

        store.clock().advance(2);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert!(store.is_empty());
    }

    #[test]
    fn clear_previous_deadline_on_unconditional_overwrite() {
        let mut store = KvStore::with_clock(ManualClock::new(0));
        store.put_with_options("k", vec![], with_ttl(1)).unwrap();
        let meta = store.put("k", vec![1]).unwrap();
        assert_eq!(meta.expires_at_ms, None);
        store.clock().advance(1);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn read_system_time_in_unix_milliseconds() {
        use std::time::{SystemTime, UNIX_EPOCH};

        let unix_ms = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        };
        let before = unix_ms();
        let now = KvStore::new().clock().now_ms();
        assert!((before..=unix_ms()).contains(&u128::from(now)));
    }
}

mod conditions {
    use super::*;

    fn version_mismatch(actual: Option<u64>) -> StoreError {
        StoreError::VersionMismatch {
            key: "k".into(),
            expected: 2,
            actual,
        }
    }

    #[test]
    fn check_presence_before_version_and_leave_failed_writes_unchanged() {
        let mut store = KvStore::with_clock(ManualClock::new(10));
        let conflicting = || WriteOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(2),
            ttl_ms: Some(0),
        };
        let expected = || WriteOptions {
            expected_version: Some(2),
            ..Default::default()
        };

        assert_eq!(
            store.put_with_options("k", vec![], conflicting()),
            Err(StoreError::KeyNotFound { key: "k".into() })
        );
        assert_eq!(
            store.put_with_options("k", vec![], expected()),
            Err(version_mismatch(None))
        );
        assert!(store.is_empty());

        let create = WriteOptions {
            only_if_absent: true,
            ..with_ttl(5)
        };
        store.put_with_options("k", vec![1], create).unwrap();
        let original = store.get("k").unwrap();
        assert_eq!(
            store.put_with_options("k", vec![], conflicting()),
            Err(StoreError::KeyAlreadyExists { key: "k".into() })
        );
        assert_eq!(
            store.put_with_options("k", vec![], expected()),
            Err(version_mismatch(Some(1)))
        );
        assert_eq!(store.get("k").unwrap(), original);

        let update = WriteOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..with_ttl(7)
        };
        let meta = store.put_with_options("k", vec![2], update).unwrap();
        assert_eq!(meta.version, 2);
        assert_eq!(meta.expires_at_ms, Some(17));
    }

    #[test]
    fn treat_expired_keys_as_absent_for_all_write_conditions() {
        let mut store = KvStore::with_clock(ManualClock::new(0));
        store.put("k", vec![]).unwrap();
        store.put_with_options("k", vec![1], with_ttl(0)).unwrap();

        let update = WriteOptions {
            only_if_present: true,
            ..Default::default()
        };
        assert_eq!(
            store.put_with_options("k", vec![], update),
            Err(StoreError::KeyNotFound { key: "k".into() })
        );
        let check_version = WriteOptions {
            expected_version: Some(2),
            ..Default::default()
        };
        assert_eq!(
            store.put_with_options("k", vec![], check_version),
            Err(version_mismatch(None))
        );
        assert!(store.is_empty());

        let create = WriteOptions {
            only_if_absent: true,
            ..Default::default()
        };
        let meta = store.put_with_options("k", vec![2], create).unwrap();
        assert_eq!(meta.version, 1);
    }

    #[test]
    fn delete_only_matching_live_versions() {
        let mut store = KvStore::with_clock(ManualClock::new(0));
        assert_eq!(store.delete_if_version("k", 2), Err(version_mismatch(None)));

        store.put("k", vec![1]).unwrap();
        assert_eq!(
            store.delete_if_version("k", 2),
            Err(version_mismatch(Some(1)))
        );
        assert_eq!(store.delete_if_version("k", 1), Ok(true));
        assert!(store.is_empty());

        store.put("k", vec![1]).unwrap();
        store.put_with_options("k", vec![2], with_ttl(0)).unwrap();
        assert_eq!(store.delete_if_version("k", 2), Err(version_mismatch(None)));
        assert_eq!(store.delete("k"), Ok(false));
    }

    #[test]
    fn describe_errors_with_key_and_version_context() {
        fn describe(error: &dyn std::error::Error) -> String {
            error.to_string()
        }

        let message = describe(&StoreError::VersionMismatch {
            key: "order".into(),
            expected: 23,
            actual: Some(47),
        });
        assert!(message.contains("order"));
        assert!(message.contains("23"));
        assert!(message.contains("47"));
        assert!(!describe(&StoreError::EmptyKey).is_empty());
        assert!(!describe(&StoreError::NoActiveTransaction).is_empty());
    }
}

mod scans {
    use super::*;

    #[test]
    fn limit_sorted_visible_entries_after_merging_changes() {
        let mut store = KvStore::with_clock(ManualClock::new(0));
        for key in ["z", "é3", "é1", "a", "é0"] {
            store.put(key, vec![1]).unwrap();
        }

        store.begin();
        store.delete("é0").unwrap();
        store.put_with_options("é1", vec![], with_ttl(0)).unwrap();
        store.put("é3", vec![3]).unwrap();
        store.begin();
        store.put("é2", vec![2]).unwrap();
        store.put("é", vec![0]).unwrap();

        let all = store.scan_prefix("", None);
        let keys: Vec<_> = all.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, ["a", "z", "é", "é2", "é3"]);
        assert_eq!(all[4].value, [3]);
        assert_eq!(all[4].version, 2);
        assert_eq!(store.len(), all.len());
        assert_eq!(store.scan_prefix("é", None), all[2..]);
        assert_eq!(store.scan_prefix("é", Some(2)), all[2..4]);
        assert!(store.scan_prefix("é", Some(0)).is_empty());
    }
}

mod transactions {
    use super::*;

    #[test]
    fn reject_commit_and_rollback_without_a_transaction() {
        let mut store = KvStore::new();
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.transaction_depth(), 0);
    }

    #[test]
    fn restore_original_entries_when_outer_transaction_rolls_back() {
        let mut store = KvStore::new();
        store.put("k", vec![1]).unwrap();
        let original = store.get("k").unwrap();

        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        store.put("k", vec![2]).unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().value, [2]);
        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert!(store.is_empty());
        store.put("new", vec![]).unwrap();

        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("k"), Ok(None));
        assert!(store.get("new").unwrap().is_some());

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("k").unwrap(), original);
        assert_eq!(store.get("new"), Ok(None));
    }

    #[test]
    fn preserve_outer_deletion_when_inner_recreation_rolls_back() {
        let mut store = KvStore::new();
        store.put("k", vec![1]).unwrap();
        store.begin();
        store.delete("k").unwrap();

        store.begin();
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.put("k", vec![2]).unwrap().version, 1);
        store.rollback().unwrap();
        assert!(store.is_empty());

        store.commit().unwrap();
        assert_eq!(store.get("k"), Ok(None));
    }

    #[test]
    fn commit_all_three_levels_in_order() {
        let mut store = KvStore::new();
        for depth in 1..=3 {
            store.begin();
            assert_eq!(store.transaction_depth(), depth);
            let meta = store.put("k", vec![depth as u8]).unwrap();
            assert_eq!(meta.version, depth as u64);
        }

        for remaining in (0..3).rev() {
            store.commit().unwrap();
            assert_eq!(store.transaction_depth(), remaining);
            let latest = store.get("k").unwrap().unwrap();
            assert_eq!(latest.value, [3]);
            assert_eq!(latest.version, 3);
        }
    }

    #[test]
    fn purge_only_current_scope_without_revealing_shadowed_entries() {
        let mut store = KvStore::with_clock(ManualClock::new(0));
        store.put("k", vec![1]).unwrap();
        store.put_with_options("old", vec![], with_ttl(0)).unwrap();

        store.begin();
        store.put_with_options("k", vec![2], with_ttl(0)).unwrap();
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert!(store.is_empty());

        store.commit().unwrap();
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.purge_expired(), 1);
    }
}
