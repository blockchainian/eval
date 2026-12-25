use p2_kv_store::*;

fn ttl(ms: u64) -> WriteOptions {
    WriteOptions {
        ttl_ms: Some(ms),
        ..Default::default()
    }
}

mod conditions {
    use super::*;

    fn mismatch(actual: Option<u64>) -> StoreError {
        StoreError::VersionMismatch {
            key: "k".into(),
            expected: 2,
            actual,
        }
    }

    #[test]
    fn missing_and_expired_keys_obey_the_same_write_rules() {
        for expired in [false, true] {
            let mut store = Store::with_clock(ManualClock::new(0));
            if expired {
                store.put_with_options("k", [], ttl(0)).unwrap();
            }

            let require_present = WriteOptions {
                only_if_present: true,
                only_if_absent: true,
                expected_version: Some(2),
                ..Default::default()
            };
            assert_eq!(
                store.put_with_options("k", [], require_present),
                Err(StoreError::KeyNotFound { key: "k".into() })
            );
            let require_version = WriteOptions {
                expected_version: Some(2),
                ..Default::default()
            };
            assert_eq!(
                store.put_with_options("k", [], require_version),
                Err(mismatch(None))
            );
            assert!(store.is_empty());

            let create = WriteOptions {
                only_if_absent: true,
                ..ttl(5)
            };
            let created = store.put_with_options("k", b"created", create).unwrap();
            assert_eq!(created.version, 1);
            assert_eq!(created.expires_at, Some(5));
        }
    }

    #[test]
    fn failed_conditions_preserve_the_live_entry() {
        let mut store = Store::with_clock(ManualClock::new(10));
        store.put_with_options("k", b"old", ttl(5)).unwrap();
        let original = store.get("k").unwrap();
        let conflict = WriteOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(2),
            ..Default::default()
        };
        assert_eq!(
            store.put_with_options("k", [], conflict),
            Err(StoreError::KeyAlreadyExists { key: "k".into() })
        );
        let stale = WriteOptions {
            expected_version: Some(2),
            ..Default::default()
        };
        assert_eq!(
            store.put_with_options("k", [], stale),
            Err(mismatch(Some(1)))
        );
        assert_eq!(store.get("k").unwrap(), original);

        let replace = WriteOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..ttl(3)
        };
        let updated = store.put_with_options("k", b"new", replace).unwrap();
        assert_eq!(updated.version, 2);
        assert_eq!(updated.expires_at, Some(13));
        assert_eq!(store.get("k").unwrap().unwrap().value, b"new");
    }

    #[test]
    fn delete_requires_a_matching_live_version() {
        let mut store = Store::with_clock(ManualClock::new(0));
        assert_eq!(store.delete_if_version("k", 2), Err(mismatch(None)));
        store.put("k", []).unwrap();
        assert_eq!(store.delete_if_version("k", 2), Err(mismatch(Some(1))));
        store.put_with_options("k", [], ttl(1)).unwrap();
        store.clock().advance(1);
        assert_eq!(store.delete_if_version("k", 2), Err(mismatch(None)));
        store.clock().set(0);
        assert!(store.delete_if_version("k", 2).unwrap());
        assert!(store.is_empty());
    }
}

mod transactions {
    use super::*;

    #[test]
    fn no_active_transaction_is_an_error() {
        let mut store = Store::new();
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.transaction_depth(), 0);
    }

    #[test]
    fn prefix_limits_apply_after_deletes_expiration_and_overwrites() {
        let mut store = Store::with_clock(ManualClock::new(0));
        for key in ["a3", "a2", "a1", "b", "0"] {
            store.put(key, b"base").unwrap();
        }
        store.begin();
        store.delete("a1").unwrap();
        store.put_with_options("a2", [], ttl(0)).unwrap();
        store.put("a3", b"latest").unwrap();
        store.put("a", b"first").unwrap();
        store.put("a\u{e9}", []).unwrap();

        let view = &store;
        let keys = |prefix, limit| {
            view.scan_prefix(prefix, limit)
                .into_iter()
                .map(|entry| entry.key)
                .collect::<Vec<_>>()
        };
        assert!(keys("a", Some(0)).is_empty());
        assert_eq!(keys("a", Some(2)), ["a", "a3"]);
        assert_eq!(keys("a", None), ["a", "a3", "a\u{e9}"]);
        assert_eq!(keys("", None), ["0", "a", "a3", "a\u{e9}", "b"]);
        assert_eq!(view.scan_prefix("a3", None)[0].value, b"latest");
        assert_eq!(view.len(), 5);
        assert_eq!(view.transaction_depth(), 1);
        store.rollback().unwrap();
        assert_eq!(store.get("a3").unwrap().unwrap().value, b"base");
    }

    #[test]
    fn outer_rollback_discards_committed_child_changes() {
        let mut store = Store::new();
        store.put("k", b"base").unwrap();
        store.begin();
        store.put("k", b"outer").unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        assert!(store.delete_if_version("k", 2).unwrap());
        assert!(store.is_empty());
        store.put("child", []).unwrap();
        store.commit().unwrap();
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.get("child").unwrap().is_some());
        store.rollback().unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("child").unwrap(), None);
    }

    #[test]
    fn child_rollback_restores_parent_deletion() {
        let mut store = Store::new();
        store.put("k", []).unwrap();
        store.begin();
        assert!(store.delete("k").unwrap());
        store.begin();
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.put("k", []).unwrap().version, 1);
        store.rollback().unwrap();
        assert!(store.is_empty());
        store.commit().unwrap();
        assert!(store.is_empty());
    }

    #[test]
    fn three_level_commit_keeps_the_latest_write() {
        let mut store = Store::new();
        for depth in 1..=3 {
            store.begin();
            assert_eq!(store.transaction_depth(), depth);
            let written = store.put("k", [depth as u8]).unwrap();
            assert_eq!(written.version, depth as u64);
        }
        for remaining in (0..3).rev() {
            store.commit().unwrap();
            assert_eq!(store.transaction_depth(), remaining);
            let entry = store.get("k").unwrap().unwrap();
            assert_eq!(entry.version, 3);
            assert_eq!(entry.value, [3]);
        }
    }
}

mod entries {
    use super::*;

    #[test]
    fn versions_follow_each_live_key() {
        let mut store = Store::new();
        assert!(store.is_empty());
        assert_eq!(store.get("a").unwrap(), None);

        let bytes = [0, 255, 1];
        let first = store.put("a", bytes).unwrap();
        assert_eq!(first.version, 1);
        assert_eq!(first.expires_at, None);
        let entry = store.get("a").unwrap().unwrap();
        assert_eq!(entry.key, "a");
        assert_eq!(entry.value, bytes);
        assert_eq!(entry.version, first.version);
        assert_eq!(entry.expires_at, None);

        assert_eq!(store.put("a", []).unwrap().version, 2);
        assert_eq!(store.put("b", b"other").unwrap().version, 1);
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());
        assert!(store.delete("a").unwrap());
        assert!(!store.delete("a").unwrap());
        assert_eq!(store.len(), 1);
        assert_eq!(store.put("a", b"new").unwrap().version, 1);
    }

    #[test]
    fn empty_keys_fail_before_preconditions() {
        let mut store = Store::new();
        let options = WriteOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..Default::default()
        };
        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(store.put("", []), Err(StoreError::EmptyKey));
        assert_eq!(
            store.put_with_options("", [], options),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }

    #[test]
    fn errors_are_descriptive() {
        let errors: Vec<(StoreError, &[&str])> = vec![
            (StoreError::EmptyKey, &["empty", "key"]),
            (StoreError::NoActiveTransaction, &["transaction"]),
            (
                StoreError::KeyAlreadyExists { key: "foo".into() },
                &["foo", "exist"],
            ),
            (
                StoreError::KeyNotFound { key: "bar".into() },
                &["bar", "found"],
            ),
            (
                StoreError::VersionMismatch {
                    key: "baz".into(),
                    expected: 7,
                    actual: Some(3),
                },
                &["baz", "version", "7", "3"],
            ),
        ];
        for (error, words) in errors {
            let error: &dyn std::error::Error = &error;
            let message = error.to_string().to_lowercase();
            for &word in words {
                assert!(message.contains(word), "{message} lacks {word}");
            }
        }
    }
}

mod expiration {
    use super::*;

    #[test]
    fn system_clock_tracks_epoch_milliseconds() {
        use std::time::{SystemTime, UNIX_EPOCH};
        let now = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        };
        let before = now();
        let timestamp = Store::new().clock().now_ms();
        assert!((before..=now()).contains(&u128::from(timestamp)));
    }

    #[test]
    fn expiry_is_inclusive_and_recreation_clears_ttl() {
        let mut store = Store::with_clock(ManualClock::new(100));
        store.put("k", b"old").unwrap();
        let updated = store.put_with_options("k", b"temp", ttl(5)).unwrap();
        assert_eq!(updated.version, 2);
        assert_eq!(updated.expires_at, Some(105));

        let view = &store;
        view.clock().advance(4);
        assert_eq!(view.get("k").unwrap().unwrap().expires_at, Some(105));
        view.clock().set(105);
        assert_eq!(view.get("k").unwrap(), None);
        assert_eq!(view.len(), 0);
        assert!(view.is_empty());
        assert!(view.scan_prefix("", None).is_empty());
        assert!(!store.delete("k").unwrap());
        let recreated = store.put("k", b"permanent").unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(recreated.expires_at, None);
    }

    #[test]
    fn zero_and_overflowing_ttls_are_purged_once() {
        let mut store = Store::with_clock(ManualClock::new(u64::MAX - 1));
        store.put_with_options("instant", [], ttl(0)).unwrap();
        assert!(store.is_empty());
        let last = store.put_with_options("last", [], ttl(10)).unwrap();
        assert_eq!(last.expires_at, Some(u64::MAX));
        assert_eq!(store.len(), 1);
        store.clock().advance(2);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        store.clock().set(0);
        assert!(store.is_empty());
    }

    #[test]
    fn purge_only_removes_local_writes_and_preserves_shadowing() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.put("k", b"base").unwrap();
        store.put_with_options("other", [], ttl(1)).unwrap();
        store.begin();
        store.put_with_options("k", b"local", ttl(1)).unwrap();
        store.clock().advance(1);
        assert!(store.is_empty());
        assert_eq!(store.purge_expired(), 1);
        store.clock().set(0);
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.get("other").unwrap().is_some());
        store.commit().unwrap();
        assert_eq!(store.get("k").unwrap(), None);
    }
}
