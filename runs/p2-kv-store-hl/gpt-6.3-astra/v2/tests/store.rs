use p2_kv_store::*;

mod transactions {
    use super::*;

    #[test]
    fn restore_or_commit_repeated_changes_in_one_transaction() {
        let mut store = Store::with_clock(ManualClock::new(10));
        store.put_with_options("k", [1], ttl(5)).unwrap();
        let original = store.get("k").unwrap();

        for rollback in [true, false] {
            store.begin();
            assert_eq!(store.put("k", [2]).unwrap().version, 2);
            assert!(store.delete("k").unwrap());
            assert_eq!(store.get("k"), Ok(None));
            assert_eq!(store.put("k", [3]).unwrap().version, 1);
            let updated = store.get("k").unwrap().unwrap();
            assert_eq!(updated.value, [3]);
            assert_eq!(updated.expires_at_ms, None);

            if rollback {
                store.rollback().unwrap();
                assert_eq!(store.get("k").unwrap(), original);
            } else {
                store.commit().unwrap();
                store.clock().advance(5);
                assert_eq!(store.get("k"), Ok(Some(updated)));
            }
            assert_eq!(store.transaction_depth(), 0);
        }
    }

    #[test]
    fn commit_inner_changes_then_undo_the_outer_transaction() {
        let mut store = Store::new();
        assert_eq!(store.commit(), Err(Error::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(Error::NoActiveTransaction));
        store.put("a", [1]).unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.put("a", [2]).unwrap().version, 2);
        assert_eq!(store.get("a").unwrap().unwrap().value, [2]);

        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.delete_if_version("a", 2), Ok(true));
        assert!(store.is_empty());
        store.put("b", [3]).unwrap();
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.get("b").unwrap().unwrap().value, [3]);

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("a").unwrap().unwrap().value, [1]);
        assert_eq!(store.get("b"), Ok(None));
    }

    #[test]
    fn roll_back_recreation_and_commit_parent_deletion() {
        let mut store = Store::new();
        store.put("k", [0]).unwrap();
        store.begin();
        assert_eq!(store.delete("k"), Ok(true));
        store.begin();
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.delete("k"), Ok(false));
        let options = WriteOptions {
            if_absent: true,
            ..Default::default()
        };
        assert_eq!(
            store.put_with_options("k", [1], options).unwrap().version,
            1
        );

        store.rollback().unwrap();
        assert!(store.is_empty());
        store.commit().unwrap();
        assert_eq!(store.get("k"), Ok(None));
    }

    #[test]
    fn scan_ordered_live_keys_across_three_levels_and_commit_all() {
        let mut store = Store::with_clock(ManualClock::new(0));
        for key in ["z", "pre2", "pre0", "pre", "a"] {
            store.put(key, [0]).unwrap();
        }
        store.begin();
        store.put_with_options("pre0", [1], ttl(1)).unwrap();
        store.put("pre10", [1]).unwrap();
        store.begin();
        store.delete("pre").unwrap();
        store.put("pre2", [2]).unwrap();
        store.begin();
        store.put("pre2", [3]).unwrap();
        store.put("preé", [3]).unwrap();
        store.clock().advance(1);

        for depth in (0..=3).rev() {
            assert_eq!(store.transaction_depth(), depth);
            assert_eq!(store.len(), 5);
            let keys = |prefix, limit| {
                store
                    .scan_prefix(prefix, limit)
                    .into_iter()
                    .map(|entry| entry.key)
                    .collect::<Vec<_>>()
            };
            assert_eq!(keys("", None), ["a", "pre10", "pre2", "preé", "z"]);
            assert_eq!(keys("pre", Some(2)), ["pre10", "pre2"]);
            assert_eq!(keys("pre", Some(20)), ["pre10", "pre2", "preé"]);
            assert!(keys("", Some(0)).is_empty());
            assert!(keys("missing", None).is_empty());
            let latest = &store.scan_prefix("pre2", None)[0];
            assert_eq!(latest.version, 3);
            assert_eq!(latest.value, [3]);
            if depth > 0 {
                store.commit().unwrap();
            }
        }
    }

    #[test]
    fn purge_expired_entries_without_revealing_shadowed_values() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.put("a", [0]).unwrap();
        store.put_with_options("b", [1], ttl(5)).unwrap();
        store.begin();
        store.put_with_options("a", [2], ttl(5)).unwrap();
        store.clock().advance(5);

        store.begin();
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        store.clock().set(0);
        assert!(store.is_empty());
        store.rollback().unwrap();
        assert_eq!(store.get("a").unwrap().unwrap().value, [2]);
        assert_eq!(store.get("b").unwrap().unwrap().value, [1]);

        store.clock().set(5);
        assert_eq!(store.purge_expired(), 2);
        assert!(store.is_empty());
        store.commit().unwrap();
        store.clock().set(0);
        assert!(store.is_empty());
    }
}

fn ttl(ms: u64) -> WriteOptions {
    WriteOptions {
        ttl_ms: Some(ms),
        ..Default::default()
    }
}

mod entries {
    use super::*;

    #[test]
    fn track_versions_and_counts_per_key() {
        let mut store = Store::new();
        assert!(store.is_empty());
        assert_eq!(store.get("é"), Ok(None));

        let bytes = vec![0, 255, 128];
        let first = store.put("é", bytes.clone()).unwrap();
        assert_eq!(first.version, 1);
        assert_eq!(first.expires_at_ms, None);
        let entry = store.get("é").unwrap().unwrap();
        assert_eq!(entry.key, "é");
        assert_eq!(entry.value, bytes);
        assert_eq!(entry.version, 1);
        assert_eq!(entry.expires_at_ms, None);

        assert_eq!(store.put("é", []).unwrap().version, 2);
        assert!(store.get("é").unwrap().unwrap().value.is_empty());
        assert_eq!(store.put("other", [1]).unwrap().version, 1);
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());
        assert_eq!(store.delete("é"), Ok(true));
        assert_eq!(store.delete("é"), Ok(false));
        assert_eq!(store.len(), 1);
        assert_eq!(store.put("é", [2]).unwrap().version, 1);
    }

    #[test]
    fn reject_empty_keys_before_checking_conditions() {
        let mut store = Store::new();
        let options = WriteOptions {
            if_present: true,
            expected_version: Some(1),
            ..ttl(1)
        };
        assert_eq!(store.get(""), Err(Error::EmptyKey));
        assert_eq!(store.put("", []), Err(Error::EmptyKey));
        assert_eq!(
            store.put_with_options("", [], options),
            Err(Error::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(Error::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(Error::EmptyKey));
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expire_at_deadline_and_restart_versions() {
        let mut store = Store::with_clock(ManualClock::new(100));
        store.put("k", [0]).unwrap();
        let update = store.put_with_options("k", [1], ttl(10)).unwrap();
        assert_eq!(update.version, 2);
        assert_eq!(update.expires_at_ms, Some(110));
        store.clock().advance(9);
        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.expires_at_ms, Some(110));
        assert_eq!(store.purge_expired(), 0);

        store.clock().advance(1);
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.delete("k"), Ok(false));
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.put("k", [2]).unwrap().version, 1);

        let immediate = store.put_with_options("x", [], ttl(0)).unwrap();
        assert_eq!(immediate.expires_at_ms, Some(110));
        assert_eq!(store.get("x"), Ok(None));
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        store.clock().set(0);
        assert_eq!(store.get("x"), Ok(None));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn saturate_clock_and_deadline_and_clear_ttl_on_overwrite() {
        let mut store = Store::with_clock(ManualClock::new(u64::MAX - 1));
        for key in ["a", "b"] {
            let meta = store.put_with_options(key, [], ttl(10)).unwrap();
            assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        }
        assert_eq!(store.put("b", []).unwrap().expires_at_ms, None);

        let view = &store;
        view.clock().advance(10);
        assert_eq!(view.clock().now_ms(), u64::MAX);
        assert_eq!(view.get("a"), Ok(None));
        assert_eq!(view.len(), 1);
        assert!(!view.is_empty());
        assert_eq!(view.scan_prefix("", None)[0].key, "b");
        assert_eq!(view.transaction_depth(), 0);
        view.clock().set(42);
        assert_eq!(view.clock().now_ms(), 42);
    }

    #[test]
    fn report_system_time_in_epoch_milliseconds() {
        use std::time::{SystemTime, UNIX_EPOCH};

        let now = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_millis()
        };
        let before = now();
        let actual = Store::new().clock().now_ms();
        assert!((before..=now()).contains(&u128::from(actual)));
    }
}

mod conditions {
    use super::*;

    fn mismatch(actual: Option<u64>) -> Error {
        Error::VersionMismatch {
            key: "k".into(),
            expected: 2,
            actual,
        }
    }

    #[test]
    fn check_presence_before_version_without_mutating_on_failure() {
        for (exists, expired) in [(false, false), (true, false), (true, true)] {
            let mut store = Store::with_clock(ManualClock::new(0));
            if exists {
                store.put_with_options("k", [1], ttl(5)).unwrap();
            }
            if expired {
                store.clock().set(5);
            }
            let original = store.get("k").unwrap();
            let live = exists && !expired;
            let actual = live.then_some(1);
            assert_eq!(store.delete_if_version("k", 2), Err(mismatch(actual)));

            for (if_absent, if_present) in
                [(false, false), (true, false), (false, true), (true, true)]
            {
                let options = WriteOptions {
                    if_absent,
                    if_present,
                    expected_version: Some(2),
                    ..ttl(50)
                };
                let error = if if_absent && live {
                    Error::KeyAlreadyExists { key: "k".into() }
                } else if if_present && !live {
                    Error::KeyNotFound { key: "k".into() }
                } else {
                    mismatch(actual)
                };
                assert_eq!(store.put_with_options("k", [2], options), Err(error));
                assert_eq!(store.get("k").unwrap(), original);
            }
            if expired {
                store.clock().set(0);
                assert_eq!(store.get("k").unwrap().unwrap().value, [1]);
                store.clock().set(5);
            }

            let options = WriteOptions {
                if_absent: !live,
                if_present: live,
                expected_version: actual,
                ..ttl(10)
            };
            let meta = store.put_with_options("k", [3], options).unwrap();
            assert_eq!(meta.version, if live { 2 } else { 1 });
            assert_eq!(meta.expires_at_ms, Some(if expired { 15 } else { 10 }));
            assert_eq!(store.delete_if_version("k", meta.version), Ok(true));
            assert!(store.is_empty());
        }
    }

    #[test]
    fn describe_errors_with_relevant_details() {
        fn check(error: &dyn std::error::Error, details: &[&str]) {
            let message = error.to_string();
            assert!(message.contains(' '), "{message}");
            for detail in details {
                assert!(message.contains(detail), "{message}");
            }
        }

        check(&Error::EmptyKey, &[]);
        check(&Error::NoActiveTransaction, &[]);
        check(&Error::KeyAlreadyExists { key: "item".into() }, &["item"]);
        check(&Error::KeyNotFound { key: "item".into() }, &["item"]);
        check(&mismatch(Some(7)), &["k", "2", "7"]);
        check(&mismatch(None), &["k", "2"]);
    }
}
