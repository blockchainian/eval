use p2_kv_store::{Clock, Entry, Error, ManualClock, Metadata, Store, WriteOptions};

fn store_at_start() -> Store<ManualClock> {
    Store::with_clock(ManualClock::new(100))
}

fn ttl(ms: u64) -> WriteOptions {
    WriteOptions {
        ttl_ms: Some(ms),
        ..Default::default()
    }
}

fn mismatch(actual: Option<u64>) -> Error {
    Error::VersionMismatch {
        key: "k".into(),
        expected: 2,
        actual,
    }
}

mod entries {
    use super::*;

    #[test]
    fn binary_values_and_independent_version_histories() {
        let mut store = store_at_start();
        assert!(store.is_empty());
        assert_eq!(store.get("a"), Ok(None));

        let first = store.put("a", [0, 255], Default::default()).unwrap();
        assert_eq!(first.version, 1);
        assert_eq!(first.expires_at_ms, None);
        let entry = Entry {
            key: "a".into(),
            value: vec![0, 255],
            version: 1,
            expires_at_ms: None,
        };
        assert_eq!(store.get("a"), Ok(Some(entry)));

        let second = store.put("a", [], Default::default()).unwrap();
        assert_eq!(second.version, 2);
        assert!(store.get("a").unwrap().unwrap().value.is_empty());
        let other = store.put("b", [1], Default::default()).unwrap();
        assert_eq!(other.version, 1);
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        assert_eq!(store.delete("a"), Ok(true));
        assert_eq!(store.delete("a"), Ok(false));
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.len(), 1);
        assert_eq!(store.put("a", [3], Default::default()), Ok(first));
    }

    #[test]
    fn empty_key_takes_priority_over_preconditions() {
        let mut store = store_at_start();
        let conditions = WriteOptions {
            only_if_present: true,
            expected_version: Some(2),
            ..Default::default()
        };
        assert_eq!(store.get(""), Err(Error::EmptyKey));
        assert_eq!(store.put("", [], conditions), Err(Error::EmptyKey));
        assert_eq!(store.delete(""), Err(Error::EmptyKey));
        assert_eq!(store.delete_if_version("", 2), Err(Error::EmptyKey));
        assert!(store.is_empty());
    }

    #[test]
    fn errors_describe_the_failure() {
        fn message(error: &dyn std::error::Error) -> String {
            error.to_string().to_lowercase()
        }

        assert!(message(&Error::EmptyKey).contains("key"));
        assert!(message(&Error::NoActiveTransaction).contains("transaction"));
        let key = String::from("example");
        assert!(message(&Error::KeyAlreadyExists { key: key.clone() }).contains(&key));
        assert!(message(&Error::KeyNotFound { key: key.clone() }).contains(&key));
        let details = message(&mismatch(Some(1)));
        assert!(details.contains('1') && details.contains('2'));
        assert_ne!(details, message(&mismatch(None)));
    }
}

mod expiration {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn default_clock_reports_epoch_milliseconds() {
        let epoch_ms = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_millis() as u64
        };
        let before = epoch_ms();
        let now = Store::new().clock().now_ms();
        assert!((before..=epoch_ms()).contains(&now));
    }

    #[test]
    fn expiry_boundary_hides_entries_until_explicit_cleanup() {
        let mut store = store_at_start();
        store.put("k", [], Default::default()).unwrap();
        let updated = store.put("k", [1], ttl(4)).unwrap();
        assert_eq!(updated.expires_at_ms, Some(104));
        store.clock().advance(3);
        assert_eq!(store.get("k").unwrap().unwrap().version, 2);
        assert_eq!(store.purge_expired(), 0);

        store.clock().advance(1);
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("k"), Ok(false));
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        store.clock().set(100);
        assert_eq!(store.get("k"), Ok(None));
    }

    #[test]
    fn zero_ttl_and_saturation_are_immediate_at_the_boundary() {
        let mut store = store_at_start();
        store.put("a", [], ttl(0)).unwrap();
        assert_eq!(store.get("a"), Ok(None));
        let long = store.put("b", [], ttl(u64::MAX)).unwrap();
        assert_eq!(long.expires_at_ms, Some(u64::MAX));
        assert_eq!(store.len(), 1);
        store.clock().advance(u64::MAX);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert!(store.is_empty());
    }

    #[test]
    fn overwrite_without_ttl_clears_the_deadline() {
        let mut store = store_at_start();
        store.put("k", [], ttl(1)).unwrap();
        store.put("k", [9], Default::default()).unwrap();
        store.clock().advance(1);
        assert_eq!(store.get("k").unwrap().unwrap().expires_at_ms, None);
    }
}

mod conditions {
    use super::*;

    #[test]
    fn absent_and_expired_keys_have_the_same_preconditions() {
        let mut store = store_at_start();
        for _ in 0..2 {
            let present = WriteOptions {
                only_if_present: true,
                expected_version: Some(2),
                ..Default::default()
            };
            let expected = WriteOptions {
                expected_version: Some(2),
                ..Default::default()
            };
            let missing = Error::KeyNotFound { key: "k".into() };
            assert_eq!(store.put("k", [], present), Err(missing));
            assert_eq!(store.put("k", [], expected), Err(mismatch(None)));
            assert_eq!(store.delete_if_version("k", 2), Err(mismatch(None)));
            assert!(store.is_empty());

            let create = WriteOptions {
                only_if_absent: true,
                ..ttl(1)
            };
            let created = store.put("k", [1], create).unwrap();
            assert_eq!(created.version, 1);
            store.clock().advance(1);
        }
    }

    #[test]
    fn failed_conditions_preserve_live_entry_and_success_updates_ttl() {
        let mut store = store_at_start();
        store.put("k", [1], ttl(8)).unwrap();
        let original = store.get("k");
        let conflicting = WriteOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(2),
            ..Default::default()
        };
        let exists = Error::KeyAlreadyExists { key: "k".into() };
        assert_eq!(store.put("k", [], conflicting), Err(exists));
        let update = WriteOptions {
            only_if_present: true,
            expected_version: Some(2),
            ..ttl(5)
        };
        assert_eq!(store.put("k", [], update), Err(mismatch(Some(1))));
        assert_eq!(store.delete_if_version("k", 2), Err(mismatch(Some(1))));
        assert_eq!(store.get("k"), original);

        let matching = WriteOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..ttl(5)
        };
        let metadata = Metadata {
            version: 2,
            expires_at_ms: Some(105),
        };
        assert_eq!(store.put("k", [2], matching), Ok(metadata));
        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert_eq!(store.get("k"), Ok(None));
    }
}

mod transactions {
    use super::*;

    #[test]
    fn no_transaction_to_finish() {
        let mut store = store_at_start();
        assert_eq!(store.depth(), 0);
        assert_eq!(store.commit(), Err(Error::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(Error::NoActiveTransaction));
    }

    #[test]
    fn prefix_limits_apply_after_transactional_visibility() {
        let mut store = store_at_start();
        for key in ["p/z", "other", "p/d", "p/a", "p"] {
            store.put(key, [1], Default::default()).unwrap();
        }
        store.begin();
        store.delete("p/a").unwrap();
        store.put("p/b", [], ttl(0)).unwrap();
        store.put("p/d", [2], Default::default()).unwrap();
        store.put("p/c", [3], Default::default()).unwrap();
        store.put("p/é", [4], Default::default()).unwrap();

        let keys = |prefix, limit| {
            store
                .scan_prefix(prefix, limit)
                .into_iter()
                .map(|entry| entry.key)
                .collect::<Vec<_>>()
        };
        assert_eq!(keys("", None), ["other", "p", "p/c", "p/d", "p/z", "p/é"]);
        assert_eq!(keys("p/", Some(2)), ["p/c", "p/d"]);
        assert!(keys("", Some(0)).is_empty());
        assert_eq!(store.scan_prefix("p/d", None)[0].value, [2]);
        assert_eq!(store.len(), 6);
        store.rollback().unwrap();
        assert_eq!(store.len(), 5);
    }

    #[test]
    fn inner_commit_preserves_the_outer_rollback_point() {
        let mut store = store_at_start();
        store.put("k", [1], Default::default()).unwrap();
        let original = store.get("k");
        store.begin();
        assert_eq!(store.depth(), 1);
        store.put("k", [2], Default::default()).unwrap();
        store.begin();
        assert_eq!(store.depth(), 2);
        assert_eq!(store.get("k").unwrap().unwrap().value, [2]);
        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        store.begin();
        assert_eq!(store.depth(), 3);
        assert_eq!(store.get("k"), Ok(None));
        store.put("new", [], Default::default()).unwrap();

        store.commit().unwrap();
        store.commit().unwrap();
        assert_eq!(store.depth(), 1);
        assert_eq!(store.get("k"), Ok(None));
        assert!(store.get("new").unwrap().is_some());
        store.rollback().unwrap();
        assert_eq!(store.get("k"), original);
        assert_eq!(store.get("new"), Ok(None));
    }

    #[test]
    fn inner_rollback_restores_outer_delete_before_commit() {
        let mut store = store_at_start();
        store.put("k", [], Default::default()).unwrap();
        store.begin();
        store.delete("k").unwrap();
        store.begin();
        let recreated = store.put("k", [5], Default::default()).unwrap();
        assert_eq!(recreated.version, 1);
        store.rollback().unwrap();
        assert!(store.is_empty());
        store.commit().unwrap();
        assert_eq!(store.get("k"), Ok(None));
    }

    #[test]
    fn all_levels_commit() {
        let mut store = store_at_start();
        for version in 1..=3 {
            store.begin();
            let written = store.put("k", [9], Default::default()).unwrap();
            assert_eq!(written.version, version);
        }
        for _ in 0..3 {
            store.commit().unwrap();
        }
        assert_eq!(store.depth(), 0);
        assert_eq!(store.get("k").unwrap().unwrap().version, 3);
    }

    #[test]
    fn cleanup_only_removes_local_expirations_and_preserves_shadowing() {
        let mut store = store_at_start();
        store.put("k", [1], Default::default()).unwrap();
        store.put("outer", [], ttl(0)).unwrap();
        store.begin();
        store.put("k", [2], ttl(0)).unwrap();
        assert!(store.is_empty());
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.get("k"), Ok(None));
        store.rollback().unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().value, [1]);
        assert_eq!(store.purge_expired(), 1);

        store.begin();
        store.put("k", [3], ttl(0)).unwrap();
        assert_eq!(store.purge_expired(), 1);
        store.commit().unwrap();
        assert!(store.is_empty());
        assert_eq!(store.purge_expired(), 0);
    }
}
