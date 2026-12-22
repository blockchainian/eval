use p2_kv_store::{Clock, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock};

fn set(store: &mut KvStore<ManualClock>, key: &str, value: &[u8]) -> EntryMeta {
    store
        .set(key, value.to_vec(), SetOptions::default())
        .unwrap()
}

fn ttl(milliseconds: u64) -> SetOptions {
    SetOptions {
        ttl_ms: Some(milliseconds),
        ..SetOptions::default()
    }
}

fn scan(
    store: &KvStore<ManualClock>,
    prefix: &str,
    limit: Option<usize>,
) -> Vec<(String, Vec<u8>)> {
    store
        .scan_prefix(prefix, limit)
        .into_iter()
        .map(|entry| (entry.key, entry.value))
        .collect()
}

mod entries {
    use super::*;

    #[test]
    fn creates_overwrites_and_deletes_byte_values() {
        let mut store = KvStore::new(ManualClock::new(100));
        assert!(store.is_empty());
        assert_eq!(store.get("key"), Ok(None));

        let first = set(&mut store, "key", &[0, 255]);
        assert_eq!(first.version, 1);
        assert_eq!(first.expires_at_ms, None);
        let entry = store.get("key").unwrap().unwrap();
        assert_eq!(entry.key, "key");
        assert_eq!(entry.value, [0, 255]);
        assert_eq!(entry.meta, first);

        let second = set(&mut store, "key", b"new");
        let other = set(&mut store, "other", b"");
        assert_eq!(second.version, 2);
        assert_eq!(other.version, 1);
        assert_eq!(store.len(), 2);

        assert_eq!(store.delete("key"), Ok(true));
        assert_eq!(store.delete("key"), Ok(false));
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(set(&mut store, "key", b"new").version, 1);

        store.delete("key").unwrap();
        store.delete("other").unwrap();
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_empty_keys_before_other_checks() {
        let mut store = KvStore::new(ManualClock::new(0));
        let options = SetOptions {
            expected_version: Some(1),
            only_if_present: true,
            ..SetOptions::default()
        };

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(store.set("", vec![], options), Err(StoreError::EmptyKey));
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expires_at_the_exact_boundary_and_restarts_versioning() {
        let mut store = KvStore::new(ManualClock::new(90));
        set(&mut store, "key", b"first");
        let updated = store.set("key", b"second".to_vec(), ttl(10)).unwrap();
        assert_eq!(updated.version, 2);
        assert_eq!(updated.expires_at_ms, Some(100));

        store.clock().advance(9);
        assert_eq!(store.get("key").unwrap().unwrap().meta, updated);
        assert_eq!(store.len(), 1);

        store.clock().advance(1);
        assert_eq!(store.get("key"), Ok(None));
        assert!(store.is_empty());
        assert_eq!(store.delete("key"), Ok(false));
        assert_eq!(set(&mut store, "key", b"third").version, 1);
    }

    #[test]
    fn zero_ttl_expires_immediately_and_purge_removes_expired_entries() {
        let mut store = KvStore::new(ManualClock::new(25));
        let immediate = store.set("immediate", vec![], ttl(0)).unwrap();
        store.set("later", vec![], ttl(1)).unwrap();
        set(&mut store, "permanent", b"");
        assert_eq!(immediate.expires_at_ms, Some(25));
        assert_eq!(store.get("immediate"), Ok(None));
        assert_eq!(store.len(), 2);

        store.clock().advance(1);
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(scan(&store, "", None), vec![("permanent".into(), vec![])]);
    }

    #[test]
    fn saturates_expiration_timestamps() {
        let mut store = KvStore::new(ManualClock::new(u64::MAX - 1));
        let entry = store.set("key", vec![], ttl(10)).unwrap();
        assert_eq!(entry.expires_at_ms, Some(u64::MAX));
        assert!(store.get("key").unwrap().is_some());

        store.clock().advance(20);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert_eq!(store.get("key"), Ok(None));
    }
}

mod conditional_operations {
    use super::*;

    fn version_mismatch(expected: u64, actual: Option<u64>) -> StoreError {
        StoreError::VersionMismatch {
            key: "key".into(),
            expected,
            actual,
        }
    }

    #[test]
    fn only_if_absent_accepts_missing_and_expired_keys() {
        let mut store = KvStore::new(ManualClock::new(0));
        let options = SetOptions {
            only_if_absent: true,
            ttl_ms: Some(1),
            ..SetOptions::default()
        };

        let first = store
            .set("key", b"first".to_vec(), options.clone())
            .unwrap();
        assert_eq!(first.version, 1);
        assert_eq!(
            store.set("key", b"rejected".to_vec(), options.clone()),
            Err(StoreError::KeyAlreadyExists { key: "key".into() })
        );
        assert_eq!(store.get("key").unwrap().unwrap().value, b"first");

        store.clock().advance(1);
        let recreated = store.set("key", b"second".to_vec(), options).unwrap();
        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn only_if_present_and_expected_version_require_a_live_match() {
        let mut store = KvStore::new(ManualClock::new(0));
        let options = SetOptions {
            only_if_present: true,
            expected_version: Some(1),
            ttl_ms: Some(1),
            ..SetOptions::default()
        };
        let not_found = StoreError::KeyNotFound { key: "key".into() };
        assert_eq!(
            store.set("key", vec![], options.clone()),
            Err(not_found.clone())
        );

        set(&mut store, "key", b"first");
        let updated = store
            .set("key", b"second".to_vec(), options.clone())
            .unwrap();
        assert_eq!(updated.version, 2);
        assert_eq!(
            store.set("key", b"rejected".to_vec(), options.clone()),
            Err(version_mismatch(1, Some(2)))
        );
        assert_eq!(store.get("key").unwrap().unwrap().value, b"second");

        store.clock().advance(1);
        assert_eq!(store.set("key", vec![], options), Err(not_found));
    }

    #[test]
    fn expected_version_reports_missing_and_expired_keys_as_absent() {
        let mut store = KvStore::new(ManualClock::new(0));
        let options = SetOptions {
            expected_version: Some(1),
            ..SetOptions::default()
        };
        assert_eq!(
            store.set("key", vec![], options.clone()),
            Err(version_mismatch(1, None))
        );

        store.set("key", vec![], ttl(0)).unwrap();
        assert_eq!(
            store.set("key", vec![], options),
            Err(version_mismatch(1, None))
        );
    }

    #[test]
    fn presence_flags_take_precedence_over_a_version_mismatch() {
        let mut store = KvStore::new(ManualClock::new(0));
        let options = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(9),
            ..SetOptions::default()
        };
        assert_eq!(
            store.set("key", vec![], options.clone()),
            Err(StoreError::KeyNotFound { key: "key".into() })
        );

        set(&mut store, "key", b"first");
        assert_eq!(
            store.set("key", vec![], options),
            Err(StoreError::KeyAlreadyExists { key: "key".into() })
        );
    }

    #[test]
    fn conditional_delete_succeeds_only_for_the_live_version() {
        let mut store = KvStore::new(ManualClock::new(0));
        assert_eq!(
            store.delete_if_version("key", 1),
            Err(version_mismatch(1, None))
        );

        store.set("key", vec![], ttl(1)).unwrap();
        assert_eq!(
            store.delete_if_version("key", 2),
            Err(version_mismatch(2, Some(1)))
        );
        assert_eq!(store.delete_if_version("key", 1), Ok(true));
        assert!(store.is_empty());

        store.set("key", vec![], ttl(1)).unwrap();
        store.clock().advance(1);
        assert_eq!(
            store.delete_if_version("key", 1),
            Err(version_mismatch(1, None))
        );
    }
}

mod scans {
    use super::*;

    #[test]
    fn scans_matching_live_keys_in_order_and_applies_the_limit() {
        let mut store = KvStore::new(ManualClock::new(0));
        set(&mut store, "pre-z", b"z");
        set(&mut store, "outside", b"outside");
        store.set("pre-a", vec![], ttl(0)).unwrap();
        set(&mut store, "pre-b", b"b");
        set(&mut store, "pre-é", b"e");

        let keys = |prefix, limit| {
            store
                .scan_prefix(prefix, limit)
                .into_iter()
                .map(|entry| entry.key)
                .collect::<Vec<_>>()
        };
        assert_eq!(keys("", None), ["outside", "pre-b", "pre-z", "pre-é"]);
        assert_eq!(keys("pre-", None), ["pre-b", "pre-z", "pre-é"]);
        assert_eq!(keys("pre-", Some(2)), ["pre-b", "pre-z"]);
        assert!(keys("pre-", Some(0)).is_empty());
        assert!(keys("unknown", None).is_empty());
    }

    #[test]
    fn scans_transactional_inserts_updates_and_deletes_without_duplicates() {
        let mut store = KvStore::new(ManualClock::new(0));
        set(&mut store, "pre-a", b"base");
        set(&mut store, "pre-b", b"base");
        set(&mut store, "pre-c", b"base");

        store.begin();
        set(&mut store, "pre-a", b"outer");
        store.delete("pre-b").unwrap();
        store.begin();
        store.set("pre-c", vec![], ttl(0)).unwrap();
        set(&mut store, "pre-d", b"inner");

        assert_eq!(
            scan(&store, "pre-", None),
            vec![
                ("pre-a".into(), b"outer".to_vec()),
                ("pre-d".into(), b"inner".to_vec()),
            ]
        );
        assert_eq!(store.len(), 2);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn reports_when_no_transaction_is_active() {
        let mut store = KvStore::new(ManualClock::new(0));
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn reads_writes_and_deletes_in_a_single_transaction() {
        let mut store = KvStore::new(ManualClock::new(0));
        set(&mut store, "key", b"base");

        store.begin();
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(set(&mut store, "key", b"transaction").version, 2);
        assert_eq!(store.get("key").unwrap().unwrap().value, b"transaction");
        assert_eq!(store.delete_if_version("key", 2), Ok(true));
        assert_eq!(store.get("key"), Ok(None));
        assert!(store.is_empty());

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().value, b"base");
    }

    #[test]
    fn inner_commit_is_discarded_by_outer_rollback() {
        let mut store = KvStore::new(ManualClock::new(0));
        set(&mut store, "original", b"base");
        store.begin();
        set(&mut store, "original", b"outer");
        store.begin();
        store.delete("original").unwrap();
        set(&mut store, "new", b"inner");

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("original"), Ok(None));
        assert_eq!(store.get("new").unwrap().unwrap().value, b"inner");

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("original").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("new"), Ok(None));
    }

    #[test]
    fn inner_rollback_preserves_outer_changes_for_commit() {
        let mut store = KvStore::new(ManualClock::new(0));
        set(&mut store, "original", b"base");
        store.begin();
        store.delete("original").unwrap();
        set(&mut store, "new", b"outer");
        store.begin();
        assert_eq!(set(&mut store, "original", b"inner").version, 1);
        store.delete("new").unwrap();

        store.rollback().unwrap();
        assert_eq!(store.get("original"), Ok(None));
        assert_eq!(store.get("new").unwrap().unwrap().value, b"outer");

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(
            scan(&store, "", None),
            vec![("new".into(), b"outer".to_vec())]
        );
    }

    #[test]
    fn commits_all_three_layers_in_order() {
        let mut store = KvStore::new(ManualClock::new(0));
        set(&mut store, "removed", b"base");
        store.begin();
        set(&mut store, "changed", b"outer");
        store.begin();
        set(&mut store, "retained", b"middle");
        store.begin();
        set(&mut store, "changed", b"inner");
        store.delete("removed").unwrap();
        assert_eq!(store.tx_depth(), 3);

        store.commit().unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(
            scan(&store, "", None),
            vec![
                ("changed".into(), b"inner".to_vec()),
                ("retained".into(), b"middle".to_vec()),
            ]
        );
        assert_eq!(store.get("changed").unwrap().unwrap().meta.version, 2);
    }

    #[test]
    fn purge_removes_only_expired_writes_in_the_innermost_layer() {
        let mut store = KvStore::new(ManualClock::new(0));
        store.set("base-expired", vec![], ttl(0)).unwrap();
        set(&mut store, "deleted", b"base");
        store.begin();
        store.set("outer-expired", vec![], ttl(0)).unwrap();
        set(&mut store, "shadowed", b"outer");
        store.begin();
        store.set("shadowed", vec![], ttl(0)).unwrap();
        store.delete("deleted").unwrap();
        assert_eq!(store.get("shadowed"), Ok(None));

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("shadowed").unwrap().unwrap().value, b"outer");
        assert_eq!(store.get("deleted"), Ok(None));
        assert_eq!(store.purge_expired(), 0);

        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("deleted").unwrap().unwrap().value, b"base");
    }
}

mod support_types {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn system_clock_reports_unix_epoch_milliseconds() {
        let before = SystemTime::now().duration_since(UNIX_EPOCH).unwrap();
        let clock_ms = u128::from(SystemClock.now_ms());
        let after = SystemTime::now().duration_since(UNIX_EPOCH).unwrap();

        assert!((before.as_millis()..=after.as_millis()).contains(&clock_ms));
    }

    #[test]
    fn manual_clock_accepts_an_explicit_timestamp() {
        let clock = ManualClock::new(100);
        clock.set(42);
        assert_eq!(clock.now_ms(), 42);
    }

    #[test]
    fn version_error_display_includes_the_key_and_versions() {
        let error = StoreError::VersionMismatch {
            key: "example-key".into(),
            expected: 42,
            actual: Some(67),
        };
        let message = error.to_string();

        assert!(message.contains("example-key"));
        assert!(message.contains("42"));
        assert!(message.contains("67"));
    }
}
