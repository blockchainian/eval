use p2_kv_store::*;

fn test_store() -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(100))
}

fn ttl(milliseconds: u64) -> PutOptions {
    PutOptions {
        ttl_ms: Some(milliseconds),
        ..Default::default()
    }
}

mod entries {
    use super::*;

    #[test]
    fn versions_follow_each_live_key() {
        let mut store = test_store();
        assert!(store.is_empty());
        assert_eq!(store.get("a").unwrap(), None);

        let bytes = vec![0, 255, 128];
        let first = store.put("a", bytes.clone()).unwrap();
        assert_eq!(first.version, 1);
        assert_eq!(first.expires_at_ms, None);
        let entry = store.get("a").unwrap().unwrap();
        assert_eq!(entry.key, "a");
        assert_eq!(entry.value, bytes);
        assert_eq!(entry.version, first.version);
        assert_eq!(entry.expires_at_ms, None);

        assert_eq!(store.put("a", vec![]).unwrap().version, 2);
        assert!(store.get("a").unwrap().unwrap().value.is_empty());
        assert_eq!(store.put("b", vec![1]).unwrap().version, 1);
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        assert!(store.delete("a").unwrap());
        assert!(!store.delete("a").unwrap());
        assert_eq!(store.get("a").unwrap(), None);
        assert_eq!(store.len(), 1);
        assert_eq!(store.put("a", vec![2]).unwrap().version, 1);
    }

    #[test]
    fn empty_keys_fail_before_preconditions() {
        let mut store = test_store();
        let options = PutOptions {
            if_present: true,
            expected_version: Some(1),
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
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn default_clock_uses_epoch_milliseconds() {
        let epoch_ms = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        };
        let start = epoch_ms();
        let now = KvStore::new().clock().now_ms();
        assert!((start..=epoch_ms()).contains(&u128::from(now)));
    }

    #[test]
    fn expiry_is_inclusive_and_resets_the_version() {
        let mut store = test_store();
        store.put("k", vec![1]).unwrap();
        let write = store.put_with_options("k", vec![2], ttl(8)).unwrap();
        assert_eq!(write.version, 2);
        assert_eq!(write.expires_at_ms, Some(108));

        store.clock().advance(7);
        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.expires_at_ms, Some(108));
        assert_eq!(store.len(), 1);

        store.clock().advance(1);
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert!(!store.delete("k").unwrap());
        assert_eq!(store.put("k", vec![3]).unwrap().version, 1);
    }

    #[test]
    fn overwriting_without_ttl_clears_expiration() {
        let mut store = test_store();
        store.put_with_options("k", vec![1], ttl(5)).unwrap();
        let write = store.put("k", vec![2]).unwrap();
        assert_eq!(write.expires_at_ms, None);
        store.clock().set(105);
        assert_eq!(store.get("k").unwrap().unwrap().value, [2]);
    }

    #[test]
    fn timestamps_saturate_at_the_last_millisecond() {
        let mut store = test_store();
        store.clock().set(u64::MAX - 1);
        let write = store.put_with_options("k", vec![], ttl(2)).unwrap();
        assert_eq!(write.expires_at_ms, Some(u64::MAX));
        assert!(!store.is_empty());

        let shared = &store;
        shared.clock().advance(2);
        assert_eq!(shared.clock().now_ms(), u64::MAX);
        assert!(shared.is_empty());
        shared.clock().set(100);
        assert_eq!(shared.clock().now_ms(), 100);
    }

    #[test]
    fn cleanup_removes_only_expired_entries_in_the_active_scope() {
        let mut store = test_store();
        store.put_with_options("base", vec![], ttl(1)).unwrap();
        store.put("k", vec![1]).unwrap();
        store.begin();
        store.put_with_options("k", vec![2], ttl(0)).unwrap();
        store.put("live", vec![3]).unwrap();
        assert_eq!(store.get("k").unwrap(), None);

        store.clock().advance(1);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 1);

        store.commit().unwrap();
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.purge_expired(), 1);
        store.clock().set(100);
        assert_eq!(store.get("base").unwrap(), None);
        assert_eq!(store.get("live").unwrap().unwrap().value, [3]);
    }
}

mod conditions {
    use super::*;

    fn version_mismatch(expected: u64, actual: Option<u64>) -> StoreError {
        StoreError::VersionMismatch {
            key: "k".into(),
            expected,
            actual,
        }
    }

    #[test]
    fn existence_errors_take_precedence_over_version_errors() {
        let mut store = test_store();
        let conflicting = || PutOptions {
            if_absent: true,
            if_present: true,
            expected_version: Some(10),
            ..ttl(0)
        };

        let missing = store.put_with_options("k", vec![1], conflicting());
        assert_eq!(missing, Err(StoreError::KeyNotFound { key: "k".into() }));
        assert!(store.is_empty());

        store.put("k", vec![2]).unwrap();
        let original = store.get("k").unwrap();
        let existing = store.put_with_options("k", vec![3], conflicting());
        assert_eq!(
            existing,
            Err(StoreError::KeyAlreadyExists { key: "k".into() })
        );
        assert_eq!(store.get("k").unwrap(), original);
    }

    #[test]
    fn conditional_writes_use_the_live_version_and_preserve_failed_state() {
        let mut store = test_store();
        let create = || PutOptions {
            if_absent: true,
            ..ttl(10)
        };
        let update = |version| PutOptions {
            if_present: true,
            expected_version: Some(version),
            ..ttl(5)
        };
        let expect_first = || PutOptions {
            expected_version: Some(1),
            ..Default::default()
        };

        let missing = store.put_with_options("k", vec![0], expect_first());
        assert_eq!(missing, Err(version_mismatch(1, None)));
        let first = store.put_with_options("k", vec![1], create()).unwrap();
        assert_eq!(first.version, 1);
        let original = store.get("k").unwrap();

        let stale = store.put_with_options("k", vec![2], update(9));
        assert_eq!(stale, Err(version_mismatch(9, Some(1))));
        assert_eq!(store.get("k").unwrap(), original);
        let second = store.put_with_options("k", vec![3], update(1)).unwrap();
        assert_eq!(second.version, 2);
        assert_eq!(second.expires_at_ms, Some(105));

        store.clock().set(105);
        let expired = store.put_with_options("k", vec![4], update(2));
        assert_eq!(expired, Err(StoreError::KeyNotFound { key: "k".into() }));
        let absent = store.put_with_options("k", vec![5], expect_first());
        assert_eq!(absent, Err(version_mismatch(1, None)));
        assert!(store.is_empty());

        let recreated = store.put_with_options("k", vec![6], create()).unwrap();
        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn conditional_delete_requires_a_live_matching_version() {
        let mut store = test_store();
        assert_eq!(
            store.delete_if_version("k", 1),
            Err(version_mismatch(1, None))
        );

        store.put("k", vec![1]).unwrap();
        assert_eq!(
            store.delete_if_version("k", 2),
            Err(version_mismatch(2, Some(1)))
        );
        assert!(store.delete_if_version("k", 1).unwrap());
        assert!(store.is_empty());

        store.put_with_options("k", vec![], ttl(0)).unwrap();
        assert_eq!(
            store.delete_if_version("k", 1),
            Err(version_mismatch(1, None))
        );
    }

    #[test]
    fn errors_describe_the_failure() {
        let cases = [
            (StoreError::EmptyKey, "key"),
            (StoreError::NoActiveTransaction, "transaction"),
            (
                StoreError::KeyNotFound {
                    key: "missing".into(),
                },
                "missing",
            ),
            (
                StoreError::KeyAlreadyExists {
                    key: "taken".into(),
                },
                "taken",
            ),
            (version_mismatch(42, None), "42"),
            (version_mismatch(42, Some(37)), "37"),
        ];
        for (error, detail) in cases {
            let message = (&error as &dyn std::error::Error).to_string();
            assert!(message.to_lowercase().contains(detail), "{message}");
        }
    }
}

mod scans {
    use super::*;

    #[test]
    fn limits_apply_after_ordering_and_filtering_the_visible_keys() {
        let mut store = test_store();
        for key in ["p/3", "p/1", "q", "p/2", "p/"] {
            store.put(key, vec![1]).unwrap();
        }
        store.begin();
        store.delete("p/1").unwrap();
        store.put_with_options("p/", vec![2], ttl(0)).unwrap();
        store.put("p/2", vec![3]).unwrap();
        store.put("p/0", vec![4]).unwrap();

        let all = store.scan_prefix("", None);
        let keys: Vec<_> = all.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, ["p/0", "p/2", "p/3", "q"]);
        assert_eq!(all[1].value, [3]);
        assert_eq!(all[1].version, 2);
        assert_eq!(store.scan_prefix("p/", None), all[..3]);
        assert_eq!(store.scan_prefix("p/", Some(2)), all[..2]);
        assert!(store.scan_prefix("", Some(0)).is_empty());
    }
}

mod transactions {
    use super::*;

    #[test]
    fn finishing_a_transaction_requires_an_active_scope() {
        let mut store = test_store();
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.transaction_depth(), 0);
    }

    #[test]
    fn outer_rollback_undoes_committed_inner_changes() {
        let mut store = test_store();
        store.put("k", vec![1]).unwrap();
        let original = store.get("k").unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        store.put("k", vec![2]).unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().value, [2]);

        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        assert!(store.delete_if_version("k", 2).unwrap());
        store.put("inner", vec![3]).unwrap();
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.get("inner").unwrap().unwrap().value, [3]);

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("k").unwrap(), original);
        assert_eq!(store.get("inner").unwrap(), None);
    }

    #[test]
    fn inner_rollback_restores_parent_changes_for_commit() {
        let mut store = test_store();
        store.put("k", vec![1]).unwrap();
        store.begin();
        store.delete("k").unwrap();
        store.put("outer", vec![2]).unwrap();

        store.begin();
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.put("k", vec![3]).unwrap().version, 1);
        store.delete("outer").unwrap();
        store.rollback().unwrap();
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.get("outer").unwrap().unwrap().value, [2]);

        store.commit().unwrap();
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.get("outer").unwrap().unwrap().value, [2]);
    }

    #[test]
    fn three_levels_commit_the_innermost_version() {
        let mut store = test_store();
        for depth in 1..=3 {
            store.begin();
            assert_eq!(store.transaction_depth(), depth);
            let write = store.put("k", vec![depth as u8]).unwrap();
            assert_eq!(write.version, depth as u64);
        }

        for depth in (0..3).rev() {
            store.commit().unwrap();
            assert_eq!(store.transaction_depth(), depth);
            let entry = store.get("k").unwrap().unwrap();
            assert_eq!(entry.version, 3);
            assert_eq!(entry.value, [3]);
        }
    }
}
