use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

fn store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(100))
}

fn put(kv: &mut KvStore<ManualClock>, key: &str, value: &[u8]) -> EntryMeta {
    kv.set(key, value.to_vec(), SetOptions::default()).unwrap()
}

fn put_with_ttl(kv: &mut KvStore<ManualClock>, key: &str, ttl_ms: u64) -> EntryMeta {
    kv.set(
        key,
        vec![1],
        SetOptions {
            ttl_ms: Some(ttl_ms),
            ..SetOptions::default()
        },
    )
    .unwrap()
}

fn mismatch(key: &str, expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: key.into(),
        expected,
        actual,
    }
}

fn keys(entries: Vec<Entry>) -> Vec<String> {
    entries.into_iter().map(|entry| entry.key).collect()
}

mod basic_operations {
    use super::*;

    #[test]
    fn stores_bytes_increments_versions_and_resets_after_delete() {
        let mut kv = store();
        assert!(kv.is_empty());
        assert_eq!(kv.get("key"), Ok(None));

        let meta = put(&mut kv, "key", &[0, 255]);
        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None,
            }
        );
        assert_eq!(
            kv.get("key"),
            Ok(Some(Entry {
                key: "key".into(),
                value: vec![0, 255],
                meta,
            }))
        );
        assert_eq!(put(&mut kv, "key", &[]).version, 2);
        assert_eq!(kv.get("key").unwrap().unwrap().value, Vec::<u8>::new());
        assert_eq!(put(&mut kv, "other", b"other").version, 1);
        assert_eq!(kv.len(), 2);
        assert!(!kv.is_empty());

        assert_eq!(kv.delete("key"), Ok(true));
        assert_eq!(kv.delete("key"), Ok(false));
        assert_eq!(kv.get("key"), Ok(None));
        assert_eq!(kv.len(), 1);

        assert_eq!(put(&mut kv, "key", b"again").version, 1);
        assert_eq!(kv.delete("other"), Ok(true));
        assert_eq!(kv.delete("key"), Ok(true));
        assert!(kv.is_empty());
    }

    #[test]
    fn rejects_empty_keys_before_other_checks() {
        let mut kv = store();
        let options = SetOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..SetOptions::default()
        };

        assert_eq!(kv.get(""), Err(StoreError::EmptyKey));
        assert_eq!(kv.set("", vec![], options), Err(StoreError::EmptyKey));
        assert_eq!(kv.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(kv.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(kv.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expires_at_the_boundary_and_restarts_version_on_creation() {
        let mut kv = store();
        put(&mut kv, "key", b"original");
        let meta = put_with_ttl(&mut kv, "key", 10);
        assert_eq!(meta.version, 2);
        assert_eq!(meta.expires_at_ms, Some(110));

        kv.clock().advance(9);
        assert_eq!(kv.get("key").unwrap().unwrap().meta, meta);
        assert_eq!(kv.len(), 1);

        kv.clock().advance(1);
        assert_eq!(kv.get("key"), Ok(None));
        assert_eq!(kv.delete("key"), Ok(false));
        assert!(kv.is_empty());

        assert_eq!(put(&mut kv, "key", b"new").version, 1);
        kv.clock().set(u64::MAX);
        assert_eq!(kv.get("key").unwrap().unwrap().value, b"new");
    }

    #[test]
    fn zero_ttl_expires_immediately_and_deadline_saturates() {
        let mut kv = store();
        let meta = put_with_ttl(&mut kv, "zero", 0);
        assert_eq!(meta.expires_at_ms, Some(100));
        assert_eq!(kv.get("zero"), Ok(None));

        kv.clock().set(u64::MAX - 1);
        let meta = put_with_ttl(&mut kv, "last", 10);
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert!(kv.get("last").unwrap().is_some());

        kv.clock().advance(2);
        assert_eq!(kv.clock().now_ms(), u64::MAX);
        assert_eq!(kv.get("last"), Ok(None));
        assert!(kv.is_empty());
    }

    #[test]
    fn purges_only_expired_base_entries() {
        let mut kv = store();
        put_with_ttl(&mut kv, "expired", 0);
        put_with_ttl(&mut kv, "live", 10);
        put(&mut kv, "persistent", b"");

        assert_eq!(kv.purge_expired(), 1);
        kv.clock().advance(10);
        assert_eq!(kv.purge_expired(), 1);
        assert_eq!(kv.purge_expired(), 0);

        kv.clock().set(0);
        assert_eq!(keys(kv.scan_prefix("", None)), ["persistent"]);
    }

    #[test]
    fn purges_only_the_innermost_writes_and_keeps_tombstones() {
        let mut kv = store();
        put_with_ttl(&mut kv, "base-expired", 5);
        put(&mut kv, "overridden", b"base");
        put(&mut kv, "deleted", b"base");
        kv.begin();
        put_with_ttl(&mut kv, "outer-expired", 5);
        put(&mut kv, "overridden", b"outer");
        kv.begin();
        put_with_ttl(&mut kv, "overridden", 5);
        put_with_ttl(&mut kv, "inner-expired", 5);
        assert_eq!(kv.delete("deleted"), Ok(true));

        kv.clock().advance(5);
        assert_eq!(kv.get("overridden"), Ok(None));
        assert!(kv.is_empty());

        assert_eq!(kv.purge_expired(), 2);
        assert_eq!(kv.get("overridden").unwrap().unwrap().value, b"outer");
        assert_eq!(keys(kv.scan_prefix("", None)), ["overridden"]);
        assert_eq!(kv.purge_expired(), 0);

        kv.commit().unwrap();
        assert_eq!(kv.purge_expired(), 1);
        kv.commit().unwrap();
        assert_eq!(kv.purge_expired(), 1);
        assert_eq!(keys(kv.scan_prefix("", None)), ["overridden"]);
    }
}

mod conditional_operations {
    use super::*;

    #[test]
    fn sets_only_when_the_required_presence_matches() {
        let mut kv = store();
        let absent = SetOptions {
            only_if_absent: true,
            ..SetOptions::default()
        };
        let present = SetOptions {
            only_if_present: true,
            ..SetOptions::default()
        };

        assert_eq!(
            kv.set("key", vec![1], present.clone()),
            Err(StoreError::KeyNotFound { key: "key".into() })
        );
        assert_eq!(kv.set("key", vec![2], absent.clone()).unwrap().version, 1);
        assert_eq!(
            kv.set("key", vec![3], absent.clone()),
            Err(StoreError::KeyAlreadyExists { key: "key".into() })
        );
        assert_eq!(kv.set("key", vec![4], present.clone()).unwrap().version, 2);

        put_with_ttl(&mut kv, "key", 0);
        assert_eq!(
            kv.set("key", vec![5], present),
            Err(StoreError::KeyNotFound { key: "key".into() })
        );
        assert_eq!(kv.set("key", vec![6], absent).unwrap().version, 1);
    }

    #[test]
    fn checks_expected_version_without_mutating_on_failure() {
        let mut kv = store();
        let options = SetOptions {
            expected_version: Some(1),
            ..SetOptions::default()
        };

        assert_eq!(
            kv.set("key", vec![8], options.clone()),
            Err(mismatch("key", 1, None))
        );
        put(&mut kv, "key", b"first");
        assert_eq!(kv.set("key", vec![2], options.clone()).unwrap().version, 2);

        let before = kv.get("key").unwrap().unwrap();
        assert_eq!(
            kv.set("key", vec![8], options.clone()),
            Err(mismatch("key", 1, Some(2)))
        );
        assert_eq!(kv.get("key"), Ok(Some(before)));

        put_with_ttl(&mut kv, "key", 0);
        assert_eq!(
            kv.set("key", vec![8], options),
            Err(mismatch("key", 1, None))
        );
    }

    #[test]
    fn checks_presence_flags_before_versions() {
        let mut kv = store();
        let both = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(7),
            ..SetOptions::default()
        };

        assert_eq!(
            kv.set("key", vec![], both.clone()),
            Err(StoreError::KeyNotFound { key: "key".into() })
        );
        put(&mut kv, "key", b"live");
        assert_eq!(
            kv.set("key", vec![], both.clone()),
            Err(StoreError::KeyAlreadyExists { key: "key".into() })
        );

        let present_at_version = SetOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..SetOptions::default()
        };
        assert_eq!(
            kv.set("key", b"updated".to_vec(), present_at_version.clone())
                .unwrap()
                .version,
            2
        );
        assert_eq!(
            kv.set("key", vec![], present_at_version),
            Err(mismatch("key", 1, Some(2)))
        );

        put_with_ttl(&mut kv, "key", 0);
        assert_eq!(
            kv.set("key", vec![], both),
            Err(StoreError::KeyNotFound { key: "key".into() })
        );
        assert_eq!(
            kv.set(
                "key",
                vec![],
                SetOptions {
                    only_if_absent: true,
                    expected_version: Some(1),
                    ..SetOptions::default()
                },
            ),
            Err(mismatch("key", 1, None))
        );
    }

    #[test]
    fn deletes_only_the_matching_live_version() {
        let mut kv = store();
        assert_eq!(
            kv.delete_if_version("key", 1),
            Err(mismatch("key", 1, None))
        );

        put(&mut kv, "key", b"first");
        put(&mut kv, "key", b"second");
        assert_eq!(
            kv.delete_if_version("key", 1),
            Err(mismatch("key", 1, Some(2)))
        );
        assert_eq!(kv.get("key").unwrap().unwrap().value, b"second");
        assert_eq!(kv.delete_if_version("key", 2), Ok(true));
        assert_eq!(kv.get("key"), Ok(None));

        put_with_ttl(&mut kv, "key", 1);
        kv.clock().advance(1);
        assert_eq!(
            kv.delete_if_version("key", 1),
            Err(mismatch("key", 1, None))
        );
    }
}

mod prefix_scans {
    use super::*;

    #[test]
    fn filters_before_limiting_and_uses_lexicographic_order() {
        let mut kv = store();

        for key in ["b", "aé", "az", "a", "a10", "a2"] {
            put(&mut kv, key, b"value");
        }
        put_with_ttl(&mut kv, "a0", 0);

        assert_eq!(
            keys(kv.scan_prefix("", None)),
            ["a", "a10", "a2", "az", "aé", "b"]
        );
        assert_eq!(keys(kv.scan_prefix("a", Some(2))), ["a", "a10"]);
        assert!(kv.scan_prefix("a", Some(0)).is_empty());
        assert!(kv.scan_prefix("missing", None).is_empty());
    }

    #[test]
    fn scans_the_current_view_without_duplicate_keys() {
        let mut kv = store();
        put(&mut kv, "x1", b"base");
        put(&mut kv, "x2", b"base");
        put(&mut kv, "x4", b"base");

        kv.begin();
        assert_eq!(kv.delete("x1"), Ok(true));
        put_with_ttl(&mut kv, "x2", 0);
        put(&mut kv, "x3", b"outer");
        kv.begin();
        put(&mut kv, "x3", b"inner");

        let entries = kv.scan_prefix("x", None);
        assert_eq!(entries[0].value, b"inner");
        assert_eq!(entries[0].meta.version, 2);
        assert_eq!(keys(entries), ["x3", "x4"]);
        assert_eq!(keys(kv.scan_prefix("x", Some(1))), ["x3"]);
        assert_eq!(kv.len(), 2);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn reports_missing_transactions() {
        let mut kv = store();
        assert_eq!(kv.tx_depth(), 0);
        assert_eq!(kv.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(kv.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn reads_uncommitted_writes_and_restores_base_on_rollback() {
        let mut kv = store();
        put(&mut kv, "key", b"base");
        kv.begin();

        let updated = put(&mut kv, "key", b"transaction");
        assert_eq!(kv.tx_depth(), 1);
        assert_eq!(updated.version, 2);
        assert_eq!(kv.get("key").unwrap().unwrap().value, b"transaction");
        assert_eq!(kv.delete_if_version("key", 2), Ok(true));
        assert!(kv.is_empty());

        kv.rollback().unwrap();
        assert_eq!(kv.tx_depth(), 0);
        let entry = kv.get("key").unwrap().unwrap();
        assert_eq!(entry.value, b"base");
        assert_eq!(entry.meta.version, 1);
    }

    #[test]
    fn inner_commit_is_discarded_with_outer_rollback() {
        let mut kv = store();
        put(&mut kv, "base", b"original");
        kv.begin();
        put(&mut kv, "outer", b"first");
        kv.begin();
        assert_eq!(kv.delete("base"), Ok(true));
        assert_eq!(put(&mut kv, "outer", b"second").version, 2);
        put(&mut kv, "inner", b"new");
        assert_eq!(kv.tx_depth(), 2);

        kv.commit().unwrap();
        assert_eq!(kv.tx_depth(), 1);
        assert_eq!(keys(kv.scan_prefix("", None)), ["inner", "outer"]);
        assert_eq!(kv.get("outer").unwrap().unwrap().value, b"second");

        kv.rollback().unwrap();
        assert_eq!(kv.tx_depth(), 0);
        assert_eq!(keys(kv.scan_prefix("", None)), ["base"]);
        assert_eq!(kv.get("base").unwrap().unwrap().value, b"original");
    }

    #[test]
    fn inner_rollback_restores_parent_before_outer_commit() {
        let mut kv = store();
        put(&mut kv, "key", b"base");
        kv.begin();
        assert_eq!(kv.delete("key"), Ok(true));
        put(&mut kv, "outer", b"parent");
        kv.begin();
        assert_eq!(put(&mut kv, "key", b"recreated").version, 1);
        assert_eq!(kv.delete("outer"), Ok(true));
        assert_eq!(keys(kv.scan_prefix("", None)), ["key"]);

        kv.rollback().unwrap();
        assert_eq!(kv.tx_depth(), 1);
        assert_eq!(kv.get("key"), Ok(None));
        assert_eq!(kv.get("outer").unwrap().unwrap().value, b"parent");

        kv.commit().unwrap();
        assert_eq!(kv.tx_depth(), 0);
        assert_eq!(keys(kv.scan_prefix("", None)), ["outer"]);
    }

    #[test]
    fn commits_three_layers_with_versions_deletes_and_original_deadlines() {
        let mut kv = store();
        put(&mut kv, "key", b"base");
        put(&mut kv, "deleted", b"base");
        kv.begin();
        put(&mut kv, "key", b"outer");
        kv.begin();
        put(&mut kv, "key", b"middle");
        assert_eq!(kv.delete("deleted"), Ok(true));
        kv.begin();
        let meta = put_with_ttl(&mut kv, "key", 10);
        put(&mut kv, "inserted", b"inner");
        assert_eq!(meta.version, 4);
        assert_eq!(kv.tx_depth(), 3);

        kv.clock().advance(9);
        for depth in (0..3).rev() {
            kv.commit().unwrap();
            assert_eq!(kv.tx_depth(), depth);
            assert_eq!(keys(kv.scan_prefix("", None)), ["inserted", "key"]);
            assert_eq!(kv.get("key").unwrap().unwrap().meta, meta);
        }

        kv.clock().advance(1);
        assert_eq!(keys(kv.scan_prefix("", None)), ["inserted"]);
        assert_eq!(kv.purge_expired(), 1);
    }
}

mod clocks_and_errors {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn system_clock_returns_unix_epoch_milliseconds() {
        let epoch_ms = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        };

        let before = epoch_ms();
        let observed = u128::from(SystemClock.now_ms());
        let after = epoch_ms();

        assert!((before..=after).contains(&observed));
    }

    #[test]
    fn formats_errors_with_the_relevant_details() {
        let cases = [
            (StoreError::EmptyKey, "key must not be empty"),
            (StoreError::NoActiveTransaction, "no active transaction"),
            (
                mismatch("key", 12, Some(7)),
                "version mismatch for key \"key\": expected 12, found 7",
            ),
            (
                mismatch("key", 12, None),
                "version mismatch for key \"key\": expected 12, key not found",
            ),
            (
                StoreError::KeyAlreadyExists { key: "key".into() },
                "key \"key\" already exists",
            ),
            (
                StoreError::KeyNotFound { key: "key".into() },
                "key \"key\" not found",
            ),
        ];

        for (error, message) in cases {
            let error: &dyn std::error::Error = &error;
            assert_eq!(error.to_string(), message);
        }
    }
}
