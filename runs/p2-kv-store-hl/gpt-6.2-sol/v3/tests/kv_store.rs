use p2_kv_store::{KvStore, StoreError, WriteOptions};

fn ttl(ttl_ms: u64) -> WriteOptions {
    WriteOptions {
        ttl_ms: Some(ttl_ms),
        ..WriteOptions::default()
    }
}

mod entries {
    use super::*;

    #[test]
    fn writes_overwrites_and_deletes_bytes() {
        let mut store = KvStore::with_manual_clock(100);
        assert!(store.is_empty());
        assert_eq!(store.get("bytes").unwrap(), None);

        let bytes = vec![0, 255, 128];
        let metadata = store.put("bytes", bytes.clone()).unwrap();
        let entry = store.get("bytes").unwrap().unwrap();
        assert_eq!(entry.key, "bytes");
        assert_eq!(entry.value, bytes);
        assert_eq!(entry.version, 1);
        assert_eq!(entry.expires_at, None);
        assert_eq!(metadata.version, 1);
        assert_eq!(metadata.expires_at, None);
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        let metadata = store.put("bytes", vec![]).unwrap();
        assert_eq!(metadata.version, 2);
        let entry = store.get("bytes").unwrap().unwrap();
        assert!(entry.value.is_empty());
        assert_eq!(entry.version, 2);
        assert_eq!(store.len(), 1);

        assert!(store.delete("bytes").unwrap());
        assert!(!store.delete("bytes").unwrap());
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.put("bytes", vec![1]).unwrap().version, 1);
        assert_eq!(store.put("other", vec![2]).unwrap().version, 1);
    }

    #[test]
    fn rejects_empty_point_keys() {
        let mut store = KvStore::with_manual_clock(0);
        let options = WriteOptions {
            only_if_present: true,
            expected_version: Some(9),
            ..WriteOptions::default()
        };

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(store.put("", vec![1]), Err(StoreError::EmptyKey));
        assert_eq!(
            store.put_with_options("", vec![1], options),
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
    fn observes_exact_expiry_and_recreates_at_version_one() {
        let mut store = KvStore::with_manual_clock(100);
        store.put("key", vec![1]).unwrap();
        let metadata = store.put_with_options("key", vec![2], ttl(10)).unwrap();
        assert_eq!(metadata.version, 2);
        assert_eq!(metadata.expires_at, Some(110));

        let view = &store;
        view.advance_time(9);
        assert_eq!(view.now_ms(), 109);
        assert_eq!(view.get("key").unwrap().unwrap().expires_at, Some(110));
        assert_eq!(view.len(), 1);
        view.set_time(110);
        assert_eq!(view.get("key").unwrap(), None);
        assert!(view.is_empty());
        assert_eq!(view.len(), 0);
        assert!(!store.delete("key").unwrap());

        let metadata = store.put("key", vec![3]).unwrap();
        assert_eq!(metadata.version, 1);
        assert_eq!(metadata.expires_at, None);
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = KvStore::with_manual_clock(5);
        let metadata = store.put_with_options("key", vec![1], ttl(0)).unwrap();
        assert_eq!(metadata.expires_at, Some(5));
        assert_eq!(store.get("key").unwrap(), None);
    }

    #[test]
    fn saturates_ttl_and_manual_clock() {
        let mut store = KvStore::with_manual_clock(u64::MAX - 1);
        let metadata = store.put_with_options("key", vec![1], ttl(10)).unwrap();
        assert_eq!(metadata.expires_at, Some(u64::MAX));
        assert!(store.get("key").unwrap().is_some());

        store.advance_time(10);
        assert_eq!(store.now_ms(), u64::MAX);
        assert_eq!(store.get("key").unwrap(), None);
    }

    #[test]
    fn cleanup_removes_only_expired_store_entries() {
        let mut store = KvStore::with_manual_clock(1);
        store.put_with_options("expired", vec![1], ttl(1)).unwrap();
        store.put_with_options("live", vec![2], ttl(10)).unwrap();
        store.put("persistent", vec![3]).unwrap();
        store.set_time(2);

        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.cleanup_expired(), 0);
        store.set_time(1);
        assert_eq!(store.get("expired").unwrap(), None);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn cleanup_stays_in_active_scope_and_preserves_delete_shadowing() {
        let mut store = KvStore::with_manual_clock(1);
        store.put("overwritten", vec![1]).unwrap();
        store.begin();
        store.put_with_options("parent", vec![2], ttl(1)).unwrap();
        store.begin();
        store
            .put_with_options("overwritten", vec![3], ttl(1))
            .unwrap();
        store.put_with_options("child", vec![4], ttl(1)).unwrap();

        store.set_time(2);
        assert_eq!(store.cleanup_expired(), 2);
        assert_eq!(store.cleanup_expired(), 0);
        store.set_time(1);
        assert_eq!(store.get("overwritten").unwrap(), None);
        assert_eq!(store.get("child").unwrap(), None);
        assert!(store.get("parent").unwrap().is_some());

        store.rollback().unwrap();
        assert_eq!(store.get("overwritten").unwrap().unwrap().value, vec![1]);
        assert_eq!(store.len(), 2);
        store.rollback().unwrap();
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn committing_cleanup_keeps_outer_value_shadowed() {
        let mut store = KvStore::with_manual_clock(1);
        store.put("key", vec![1]).unwrap();
        store.begin();
        store.begin();
        store.put_with_options("key", vec![2], ttl(0)).unwrap();

        assert_eq!(store.cleanup_expired(), 1);
        store.commit().unwrap();
        assert_eq!(store.get("key").unwrap(), None);
        store.commit().unwrap();
        store.set_time(0);
        assert_eq!(store.get("key").unwrap(), None);
    }
}

mod conditions {
    use super::*;

    fn mismatch(expected: u64, actual: Option<u64>) -> StoreError {
        StoreError::VersionMismatch {
            key: "key".into(),
            expected,
            actual,
        }
    }

    #[test]
    fn only_if_absent_creates_missing_and_expired_keys() {
        let mut store = KvStore::with_manual_clock(0);
        let options = WriteOptions {
            ttl_ms: Some(1),
            only_if_absent: true,
            ..WriteOptions::default()
        };

        let metadata = store
            .put_with_options("key", vec![1], options.clone())
            .unwrap();
        assert_eq!(metadata.version, 1);
        assert_eq!(metadata.expires_at, Some(1));
        assert_eq!(
            store.put_with_options("key", vec![2], options.clone()),
            Err(StoreError::KeyAlreadyExists { key: "key".into() })
        );
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![1]);

        store.set_time(1);
        let metadata = store.put_with_options("key", vec![3], options).unwrap();
        assert_eq!(metadata.version, 1);
        assert_eq!(metadata.expires_at, Some(2));
    }

    #[test]
    fn only_if_present_requires_live_key() {
        let mut store = KvStore::with_manual_clock(0);
        let options = WriteOptions {
            ttl_ms: Some(1),
            only_if_present: true,
            ..WriteOptions::default()
        };

        assert_eq!(
            store.put_with_options("key", vec![1], options.clone()),
            Err(StoreError::KeyNotFound { key: "key".into() })
        );
        store.put("key", vec![2]).unwrap();
        let metadata = store
            .put_with_options("key", vec![3], options.clone())
            .unwrap();
        assert_eq!(metadata.version, 2);
        assert_eq!(metadata.expires_at, Some(1));

        store.set_time(1);
        assert_eq!(
            store.put_with_options("key", vec![4], options),
            Err(StoreError::KeyNotFound { key: "key".into() })
        );
        assert!(store.is_empty());
    }

    #[test]
    fn expected_version_checks_live_state_before_writing() {
        let mut store = KvStore::with_manual_clock(0);
        let options = WriteOptions {
            ttl_ms: Some(2),
            expected_version: Some(1),
            ..WriteOptions::default()
        };

        assert_eq!(
            store.put_with_options("key", vec![1], options.clone()),
            Err(mismatch(1, None))
        );
        store.put("key", vec![2]).unwrap();
        let metadata = store
            .put_with_options("key", vec![3], options.clone())
            .unwrap();
        assert_eq!(metadata.version, 2);
        let prior_entry = store.get("key").unwrap();
        assert_eq!(
            store.put_with_options("key", vec![4], options.clone()),
            Err(mismatch(1, Some(2)))
        );
        assert_eq!(store.get("key").unwrap(), prior_entry);

        store.set_time(2);
        assert_eq!(
            store.put_with_options("key", vec![5], options),
            Err(mismatch(1, None))
        );
    }

    #[test]
    fn combined_conditions_report_the_first_failure() {
        let mut store = KvStore::with_manual_clock(0);
        let options = WriteOptions {
            ttl_ms: Some(7),
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(10),
        };

        assert_eq!(
            store.put_with_options("key", vec![1], options.clone()),
            Err(StoreError::KeyNotFound { key: "key".into() })
        );
        store.put_with_options("key", vec![2], ttl(1)).unwrap();
        let prior_entry = store.get("key").unwrap();
        assert_eq!(
            store.put_with_options("key", vec![3], options.clone()),
            Err(StoreError::KeyAlreadyExists { key: "key".into() })
        );
        assert_eq!(store.get("key").unwrap(), prior_entry);

        store.set_time(1);
        assert_eq!(
            store.put_with_options("key", vec![4], options),
            Err(StoreError::KeyNotFound { key: "key".into() })
        );
        store.set_time(0);
        assert_eq!(store.get("key").unwrap(), prior_entry);
    }

    #[test]
    fn conditional_delete_requires_matching_live_version() {
        let mut store = KvStore::with_manual_clock(0);
        assert_eq!(store.delete_if_version("key", 1), Err(mismatch(1, None)));
        store.put("key", vec![1]).unwrap();

        assert_eq!(store.delete_if_version("key", 2), Err(mismatch(2, Some(1))));
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![1]);
        assert!(store.delete_if_version("key", 1).unwrap());
        assert!(store.is_empty());

        store.put_with_options("key", vec![2], ttl(1)).unwrap();
        store.set_time(1);
        assert_eq!(store.delete_if_version("key", 1), Err(mismatch(1, None)));
    }
}

mod scans {
    use super::*;

    fn keys(store: &KvStore, prefix: &str, limit: Option<usize>) -> Vec<String> {
        store
            .scan_prefix(prefix, limit)
            .into_iter()
            .map(|entry| entry.key)
            .collect()
    }

    #[test]
    fn scans_ordered_live_keys_and_limits_results_in_the_active_view() {
        let mut store = KvStore::with_manual_clock(0);
        for key in ["other", "project/🪴", "project/b", "project/a"] {
            store.put(key, vec![1]).unwrap();
        }
        store
            .put_with_options("project/0", vec![1], ttl(0))
            .unwrap();
        store.begin();
        store.delete("project/a").unwrap();
        store.put("project/b", vec![2]).unwrap();
        store.begin();
        store.put("project/c", vec![3]).unwrap();

        assert_eq!(
            keys(&store, "", None),
            ["other", "project/b", "project/c", "project/🪴"]
        );
        assert_eq!(
            keys(&store, "project/", None),
            ["project/b", "project/c", "project/🪴"]
        );
        assert_eq!(
            keys(&store, "project/", Some(2)),
            ["project/b", "project/c"]
        );
        assert!(keys(&store, "project/", Some(0)).is_empty());
        assert!(keys(&store, "missing", None).is_empty());
        let entries = store.scan_prefix("project/b", None);
        assert_eq!(entries[0].value, vec![2]);
        assert_eq!(entries[0].version, 2);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn rolls_back_single_transaction() {
        let mut store = KvStore::with_manual_clock(0);
        store.put("original", vec![1]).unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        store.delete("original").unwrap();
        assert!(store.is_empty());
        store.put("new", vec![2]).unwrap();
        assert_eq!(store.get("new").unwrap().unwrap().value, vec![2]);
        assert_eq!(store.len(), 1);

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert!(store.get("original").unwrap().is_some());
        assert_eq!(store.get("new").unwrap(), None);
    }

    #[test]
    fn inner_commit_is_discarded_by_outer_rollback() {
        let mut store = KvStore::with_manual_clock(0);
        store.put("key", vec![0]).unwrap();
        store.begin();
        store.put("key", vec![1]).unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        store.delete("key").unwrap();
        store.put("inner", vec![2]).unwrap();

        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("key").unwrap(), None);
        assert!(store.get("inner").unwrap().is_some());
        store.rollback().unwrap();
        let entry = store.get("key").unwrap().unwrap();
        assert_eq!(entry.value, vec![0]);
        assert_eq!(entry.version, 1);
        assert_eq!(store.get("inner").unwrap(), None);
    }

    #[test]
    fn inner_rollback_preserves_outer_changes_for_commit() {
        let mut store = KvStore::with_manual_clock(0);
        store.put("base", vec![0]).unwrap();
        store.begin();
        store.delete("base").unwrap();
        store.put("outer", vec![1]).unwrap();
        store.begin();
        store.put("base", vec![2]).unwrap();
        store.put("outer", vec![2]).unwrap();

        store.rollback().unwrap();
        assert_eq!(store.get("base").unwrap(), None);
        assert_eq!(store.get("outer").unwrap().unwrap().value, vec![1]);
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.len(), 1);
        assert_eq!(store.get("outer").unwrap().unwrap().version, 1);
    }

    #[test]
    fn commits_all_three_levels() {
        let mut store = KvStore::with_manual_clock(0);
        store.begin();
        store.put("shared", vec![1]).unwrap();
        store.begin();
        store.put("other", vec![2]).unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 3);
        store.put("shared", vec![3]).unwrap();

        for depth in [2, 1, 0] {
            store.commit().unwrap();
            assert_eq!(store.transaction_depth(), depth);
            assert_eq!(store.len(), 2);
            let entry = store.get("shared").unwrap().unwrap();
            assert_eq!(entry.value, vec![3]);
            assert_eq!(entry.version, 2);
        }
    }

    #[test]
    fn deeply_nested_commits_remain_reversible() {
        let mut store = KvStore::with_manual_clock(0);
        store.put("key", vec![0]).unwrap();
        const DEPTH: usize = 4096;
        for _ in 0..DEPTH {
            store.begin();
        }
        assert_eq!(store.transaction_depth(), DEPTH);
        let metadata = store.put("key", vec![1]).unwrap();
        assert_eq!(metadata.version, 2);

        for _ in 1..DEPTH {
            store.commit().unwrap();
        }
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![1]);
        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![0]);
    }

    #[test]
    fn rejects_commit_and_rollback_without_transaction() {
        let mut store = KvStore::with_manual_clock(0);
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }
}

mod diagnostics {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn system_clock_reports_unix_milliseconds() {
        fn unix_milliseconds() -> u128 {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        }

        let before = unix_milliseconds();
        let observed = u128::from(KvStore::new().now_ms());
        let after = unix_milliseconds();
        assert!((before..=after).contains(&observed));
    }

    #[test]
    fn errors_describe_the_failure() {
        let empty_key: &dyn std::error::Error = &StoreError::EmptyKey;
        let empty_message = empty_key.to_string().to_lowercase();
        assert!(empty_message.contains("empty") && empty_message.contains("key"));
        assert!(StoreError::NoActiveTransaction
            .to_string()
            .to_lowercase()
            .contains("transaction"));

        let mismatch_message = StoreError::VersionMismatch {
            key: "example".into(),
            expected: 17,
            actual: Some(24),
        }
        .to_string();
        for text in ["example", "17", "24"] {
            assert!(mismatch_message.contains(text));
        }
        for error in [
            StoreError::KeyAlreadyExists {
                key: "example".into(),
            },
            StoreError::KeyNotFound {
                key: "example".into(),
            },
        ] {
            assert!(error.to_string().contains("example"));
        }
    }
}
