use p2_kv_store::{
    Clock, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

fn create_manual_store(initial_ms: u64) -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(initial_ms))
}

mod basic_operations {
    use super::*;

    #[test]
    fn set_and_get_returns_entry_with_version_one() {
        let mut store = create_manual_store(1_000);

        assert_eq!(store.get("missing"), Ok(None));

        let meta = store
            .set("greeting", b"hello".to_vec(), SetOptions::default())
            .expect("initial set should succeed");

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None,
            }
        );

        let entry = store
            .get("greeting")
            .expect("get should succeed")
            .expect("entry should exist");

        assert_eq!(entry.key, "greeting");
        assert_eq!(entry.value, b"hello");
        assert_eq!(entry.meta, meta);
    }

    #[test]
    fn overwrite_increments_version_and_replaces_payload() {
        let mut store = create_manual_store(1_000);

        let first_meta = store
            .set("counter", b"one".to_vec(), SetOptions::default())
            .expect("first set should succeed");
        let second_meta = store
            .set("counter", b"two".to_vec(), SetOptions::default())
            .expect("second set should succeed");
        let third_meta = store
            .set("counter", b"three".to_vec(), SetOptions::default())
            .expect("third set should succeed");

        assert_eq!(first_meta.version, 1);
        assert_eq!(second_meta.version, 2);
        assert_eq!(third_meta.version, 3);

        let entry = store
            .get("counter")
            .expect("get should succeed")
            .expect("entry should exist");

        assert_eq!(entry.value, b"three");
        assert_eq!(entry.meta.version, 3);
    }

    #[test]
    fn delete_removes_live_key_and_recreating_resets_version() {
        let mut store = create_manual_store(1_000);
        store
            .set("session", b"v1".to_vec(), SetOptions::default())
            .expect("first set should succeed");
        store
            .set("session", b"v2".to_vec(), SetOptions::default())
            .expect("second set should succeed");

        assert_eq!(store.delete("session"), Ok(true));
        assert_eq!(store.get("session"), Ok(None));
        assert_eq!(store.delete("session"), Ok(false));

        let recreated_meta = store
            .set("session", b"fresh".to_vec(), SetOptions::default())
            .expect("recreating deleted key should succeed");

        assert_eq!(recreated_meta.version, 1);
    }

    #[test]
    fn len_and_is_empty_track_live_keys() {
        let mut store = create_manual_store(1_000);

        assert!(store.is_empty());
        assert_eq!(store.len(), 0);

        store
            .set("alpha", b"1".to_vec(), SetOptions::default())
            .expect("set alpha should succeed");
        store
            .set("beta", b"2".to_vec(), SetOptions::default())
            .expect("set beta should succeed");
        store
            .set("alpha", b"1-updated".to_vec(), SetOptions::default())
            .expect("overwrite alpha should succeed");

        assert!(!store.is_empty());
        assert_eq!(store.len(), 2);

        store.delete("alpha").expect("delete alpha should succeed");
        assert_eq!(store.len(), 1);

        store.delete("beta").expect("delete beta should succeed");
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn empty_key_is_rejected_across_point_operations() {
        let mut store = create_manual_store(1_000);

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set("", b"payload".to_vec(), SetOptions::default()),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    }

    #[test]
    fn empty_key_takes_precedence_over_conditional_set_options() {
        let mut store = create_manual_store(1_000);
        let options = SetOptions {
            ttl_ms: Some(100),
            expected_version: Some(1),
            only_if_absent: false,
            only_if_present: true,
        };

        assert_eq!(
            store.set("", b"payload".to_vec(), options),
            Err(StoreError::EmptyKey)
        );
    }
}

mod ttl_expiration {
    use super::*;

    #[test]
    fn entry_is_visible_before_expiry_and_hidden_at_exact_boundary() {
        let mut store = create_manual_store(1_000);
        let options = SetOptions {
            ttl_ms: Some(500),
            ..SetOptions::default()
        };

        let meta = store
            .set("token", b"abc".to_vec(), options)
            .expect("set with ttl should succeed");
        assert_eq!(meta.expires_at_ms, Some(1_500));

        store.clock().set(1_499);
        assert!(store.get("token").expect("get should succeed").is_some());
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        store.clock().set(1_500);
        assert_eq!(store.get("token"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("token"), Ok(false));
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = create_manual_store(2_000);
        let options = SetOptions {
            ttl_ms: Some(0),
            ..SetOptions::default()
        };

        let meta = store
            .set("ephemeral", b"gone".to_vec(), options)
            .expect("set with zero ttl should succeed");

        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, Some(2_000));
        assert_eq!(store.get("ephemeral"), Ok(None));
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn recreating_expired_key_resets_version_to_one() {
        let mut store = create_manual_store(1_000);
        store
            .set("cache", b"v1".to_vec(), SetOptions::default())
            .expect("first set should succeed");
        let second_meta = store
            .set(
                "cache",
                b"v2".to_vec(),
                SetOptions {
                    ttl_ms: Some(250),
                    ..SetOptions::default()
                },
            )
            .expect("second set should succeed");
        assert_eq!(second_meta.version, 2);

        store.clock().advance(250);
        assert_eq!(store.get("cache"), Ok(None));

        let recreated_meta = store
            .set("cache", b"v3".to_vec(), SetOptions::default())
            .expect("recreating expired key should succeed");
        assert_eq!(recreated_meta.version, 1);
    }

    #[test]
    fn ttl_addition_saturates_at_u64_max() {
        let mut store = create_manual_store(u64::MAX - 10);
        let meta = store
            .set(
                "far_future",
                b"stays".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..SetOptions::default()
                },
            )
            .expect("set with saturating ttl should succeed");

        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
    }

    #[test]
    fn purge_expired_at_base_removes_only_expired_entries() {
        let mut store = create_manual_store(1_000);
        store
            .set("permanent", b"keep".to_vec(), SetOptions::default())
            .expect("set permanent should succeed");
        store
            .set(
                "long_lived",
                b"keep".to_vec(),
                SetOptions {
                    ttl_ms: Some(1_000),
                    ..SetOptions::default()
                },
            )
            .expect("set long_lived should succeed");
        store
            .set(
                "short_a",
                b"drop".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..SetOptions::default()
                },
            )
            .expect("set short_a should succeed");
        store
            .set(
                "short_b",
                b"drop".to_vec(),
                SetOptions {
                    ttl_ms: Some(200),
                    ..SetOptions::default()
                },
            )
            .expect("set short_b should succeed");

        store.clock().advance(200);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 2);
        assert!(store.get("permanent").expect("get should succeed").is_some());
        assert!(store.get("long_lived").expect("get should succeed").is_some());
    }

    #[test]
    fn purge_expired_in_transaction_does_not_resurrect_outer_live_key() {
        let mut store = create_manual_store(1_000);
        store
            .set("shared", b"base-value".to_vec(), SetOptions::default())
            .expect("base set shared should succeed");
        store
            .set("outer_only", b"still-here".to_vec(), SetOptions::default())
            .expect("base set outer_only should succeed");

        store.begin();
        store
            .set(
                "shared",
                b"inner-temp".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..SetOptions::default()
                },
            )
            .expect("inner overwrite should succeed");
        store
            .set(
                "inner_only",
                b"inner-drop".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..SetOptions::default()
                },
            )
            .expect("inner insert should succeed");

        store.clock().advance(100);

        let purged = store.purge_expired();
        assert_eq!(purged, 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.get("shared"), Ok(None));
        assert_eq!(store.get("inner_only"), Ok(None));
        assert!(store.get("outer_only").expect("get should succeed").is_some());
        assert_eq!(store.len(), 1);

        store.rollback().expect("rollback should succeed");

        let restored = store
            .get("shared")
            .expect("get after rollback should succeed")
            .expect("outer key should be restored on rollback");
        assert_eq!(restored.value, b"base-value");
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn only_if_absent_succeeds_on_absent_and_expired_and_fails_on_live() {
        let mut store = create_manual_store(1_000);
        let absent_opts = SetOptions {
            only_if_absent: true,
            ttl_ms: Some(100),
            ..SetOptions::default()
        };

        let first_meta = store
            .set("lock", b"owner-1".to_vec(), absent_opts.clone())
            .expect("only_if_absent on absent key should succeed");
        assert_eq!(first_meta.version, 1);

        let conflict = store.set("lock", b"owner-2".to_vec(), absent_opts.clone());
        assert_eq!(
            conflict,
            Err(StoreError::KeyAlreadyExists {
                key: "lock".to_string(),
            })
        );
        let live_entry = store
            .get("lock")
            .expect("get should succeed")
            .expect("original entry must remain");
        assert_eq!(live_entry.value, b"owner-1");
        assert_eq!(live_entry.meta.version, 1);

        store.clock().advance(100);

        let reacquired_meta = store
            .set("lock", b"owner-2".to_vec(), absent_opts)
            .expect("only_if_absent on expired key should succeed");
        assert_eq!(reacquired_meta.version, 1);
    }

    #[test]
    fn only_if_present_fails_on_absent_and_expired_and_succeeds_on_live() {
        let mut store = create_manual_store(1_000);
        let present_opts = SetOptions {
            only_if_present: true,
            ..SetOptions::default()
        };

        assert_eq!(
            store.set("profile", b"v1".to_vec(), present_opts.clone()),
            Err(StoreError::KeyNotFound {
                key: "profile".to_string(),
            })
        );
        assert_eq!(store.get("profile"), Ok(None));

        store
            .set(
                "profile",
                b"v1".to_vec(),
                SetOptions {
                    ttl_ms: Some(200),
                    ..SetOptions::default()
                },
            )
            .expect("initial set should succeed");

        let updated_meta = store
            .set(
                "profile",
                b"v2".to_vec(),
                SetOptions {
                    ttl_ms: Some(200),
                    only_if_present: true,
                    ..SetOptions::default()
                },
            )
            .expect("only_if_present on live key should succeed");
        assert_eq!(updated_meta.version, 2);

        store.clock().advance(200);

        assert_eq!(
            store.set("profile", b"v3".to_vec(), present_opts),
            Err(StoreError::KeyNotFound {
                key: "profile".to_string(),
            })
        );
        assert_eq!(store.get("profile"), Ok(None));
    }

    #[test]
    fn expected_version_checks_live_version_and_rejects_mismatch_or_expired() {
        let mut store = create_manual_store(1_000);

        assert_eq!(
            store.set(
                "doc",
                b"draft".to_vec(),
                SetOptions {
                    expected_version: Some(1),
                    ..SetOptions::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "doc".to_string(),
                expected: 1,
                actual: None,
            })
        );

        store
            .set(
                "doc",
                b"v1".to_vec(),
                SetOptions {
                    ttl_ms: Some(300),
                    ..SetOptions::default()
                },
            )
            .expect("initial set should succeed");

        assert_eq!(
            store.set(
                "doc",
                b"stale".to_vec(),
                SetOptions {
                    expected_version: Some(2),
                    ..SetOptions::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "doc".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(
            store
                .get("doc")
                .expect("get should succeed")
                .expect("entry should remain unchanged")
                .value,
            b"v1"
        );

        let updated_meta = store
            .set(
                "doc",
                b"v2".to_vec(),
                SetOptions {
                    ttl_ms: Some(300),
                    expected_version: Some(1),
                    ..SetOptions::default()
                },
            )
            .expect("matching expected_version should succeed");
        assert_eq!(updated_meta.version, 2);

        store.clock().advance(300);

        assert_eq!(
            store.set(
                "doc",
                b"v3".to_vec(),
                SetOptions {
                    expected_version: Some(2),
                    ..SetOptions::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "doc".to_string(),
                expected: 2,
                actual: None,
            })
        );
    }

    #[test]
    fn combined_absent_and_present_flags_follow_validation_order() {
        let mut store = create_manual_store(1_000);
        let impossible_opts = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(99),
            ttl_ms: None,
        };

        assert_eq!(
            store.set("record", b"a".to_vec(), impossible_opts.clone()),
            Err(StoreError::KeyNotFound {
                key: "record".to_string(),
            })
        );

        store
            .set("record", b"live".to_vec(), SetOptions::default())
            .expect("plain set should succeed");

        assert_eq!(
            store.set("record", b"b".to_vec(), impossible_opts),
            Err(StoreError::KeyAlreadyExists {
                key: "record".to_string(),
            })
        );
        assert_eq!(
            store
                .get("record")
                .expect("get should succeed")
                .expect("live entry must not mutate")
                .value,
            b"live"
        );
    }

    #[test]
    fn combined_only_if_present_and_expected_version_validates_both() {
        let mut store = create_manual_store(1_000);
        store
            .set("config", b"v1".to_vec(), SetOptions::default())
            .expect("initial set should succeed");

        let meta = store
            .set(
                "config",
                b"v2".to_vec(),
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(1),
                    ..SetOptions::default()
                },
            )
            .expect("matching present and version should succeed");
        assert_eq!(meta.version, 2);

        assert_eq!(
            store.set(
                "config",
                b"v3".to_vec(),
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(1),
                    ..SetOptions::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "config".to_string(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert_eq!(
            store
                .get("config")
                .expect("get should succeed")
                .expect("entry should stay at v2")
                .value,
            b"v2"
        );
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn delete_if_version_succeeds_on_matching_version() {
        let mut store = create_manual_store(1_000);
        store
            .set("job", b"pending".to_vec(), SetOptions::default())
            .expect("first set should succeed");
        store
            .set("job", b"running".to_vec(), SetOptions::default())
            .expect("second set should succeed");

        assert_eq!(store.delete_if_version("job", 2), Ok(true));
        assert_eq!(store.get("job"), Ok(None));
    }

    #[test]
    fn delete_if_version_fails_on_mismatch_without_mutating() {
        let mut store = create_manual_store(1_000);
        store
            .set("job", b"pending".to_vec(), SetOptions::default())
            .expect("set should succeed");

        assert_eq!(
            store.delete_if_version("job", 2),
            Err(StoreError::VersionMismatch {
                key: "job".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert!(store.get("job").expect("get should succeed").is_some());
    }

    #[test]
    fn delete_if_version_fails_on_absent_and_expired_keys() {
        let mut store = create_manual_store(1_000);

        assert_eq!(
            store.delete_if_version("unknown", 1),
            Err(StoreError::VersionMismatch {
                key: "unknown".to_string(),
                expected: 1,
                actual: None,
            })
        );

        store
            .set(
                "lease",
                b"active".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..SetOptions::default()
                },
            )
            .expect("set lease should succeed");
        store.clock().advance(50);

        assert_eq!(
            store.delete_if_version("lease", 1),
            Err(StoreError::VersionMismatch {
                key: "lease".to_string(),
                expected: 1,
                actual: None,
            })
        );
    }
}

mod prefix_scan {
    use super::*;

    #[test]
    fn scan_empty_prefix_returns_all_live_keys_in_lexicographical_order() {
        let mut store = create_manual_store(1_000);
        for key in ["zeta", "alpha", "beta", "alpha/1"] {
            store
                .set(key, key.as_bytes().to_vec(), SetOptions::default())
                .expect("set should succeed");
        }

        let entries = store.scan_prefix("", None);
        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();

        assert_eq!(keys, vec!["alpha", "alpha/1", "beta", "zeta"]);
    }

    #[test]
    fn scan_specific_prefix_filters_and_respects_limits() {
        let mut store = create_manual_store(1_000);
        for key in ["user:2", "post:1", "user:1", "user:3"] {
            store
                .set(key, key.as_bytes().to_vec(), SetOptions::default())
                .expect("set should succeed");
        }

        let all_users: Vec<String> = store
            .scan_prefix("user:", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(all_users, vec!["user:1", "user:2", "user:3"]);

        let limited_users: Vec<String> = store
            .scan_prefix("user:", Some(2))
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(limited_users, vec!["user:1", "user:2"]);

        assert!(store.scan_prefix("user:", Some(0)).is_empty());
        assert!(store.scan_prefix("nonexistent:", None).is_empty());
    }

    #[test]
    fn scan_prefix_excludes_expired_entries() {
        let mut store = create_manual_store(1_000);
        store
            .set(
                "evt:1",
                b"expired".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..SetOptions::default()
                },
            )
            .expect("set evt:1 should succeed");
        store
            .set(
                "evt:2",
                b"live".to_vec(),
                SetOptions {
                    ttl_ms: Some(500),
                    ..SetOptions::default()
                },
            )
            .expect("set evt:2 should succeed");
        store
            .set("evt:3", b"permanent".to_vec(), SetOptions::default())
            .expect("set evt:3 should succeed");

        store.clock().advance(100);

        let keys: Vec<String> = store
            .scan_prefix("evt:", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(keys, vec!["evt:2", "evt:3"]);
    }

    #[test]
    fn scan_prefix_reflects_uncommitted_transaction_changes_without_duplicates() {
        let mut store = create_manual_store(1_000);
        store
            .set("ns:a", b"base-a".to_vec(), SetOptions::default())
            .expect("set ns:a should succeed");
        store
            .set("ns:b", b"base-b".to_vec(), SetOptions::default())
            .expect("set ns:b should succeed");
        store
            .set("ns:c", b"base-c".to_vec(), SetOptions::default())
            .expect("set ns:c should succeed");

        store.begin();
        store
            .set("ns:a", b"tx-a".to_vec(), SetOptions::default())
            .expect("update ns:a should succeed");
        store.delete("ns:b").expect("delete ns:b should succeed");
        store
            .set("ns:d", b"tx-d".to_vec(), SetOptions::default())
            .expect("insert ns:d should succeed");

        let entries = store.scan_prefix("ns:", None);
        let pairs: Vec<(&str, &[u8])> = entries
            .iter()
            .map(|entry| (entry.key.as_str(), entry.value.as_slice()))
            .collect();

        assert_eq!(
            pairs,
            vec![
                ("ns:a", b"tx-a".as_slice()),
                ("ns:c", b"base-c".as_slice()),
                ("ns:d", b"tx-d".as_slice()),
            ]
        );
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_without_active_transaction_return_error() {
        let mut store = create_manual_store(1_000);

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn single_transaction_supports_read_your_writes_and_commit() {
        let mut store = create_manual_store(1_000);
        store
            .set("base", b"old".to_vec(), SetOptions::default())
            .expect("base set should succeed");

        store.begin();
        assert_eq!(store.tx_depth(), 1);

        store
            .set("base", b"new".to_vec(), SetOptions::default())
            .expect("tx overwrite should succeed");
        store
            .set("added", b"fresh".to_vec(), SetOptions::default())
            .expect("tx insert should succeed");

        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());
        assert_eq!(
            store
                .get("base")
                .expect("get should succeed")
                .expect("base should exist")
                .value,
            b"new"
        );
        assert_eq!(
            store
                .get("added")
                .expect("get should succeed")
                .expect("added should exist")
                .value,
            b"fresh"
        );

        store.commit().expect("commit should succeed");
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.len(), 2);
        assert_eq!(
            store
                .get("base")
                .expect("get should succeed")
                .expect("base should persist")
                .meta
                .version,
            2
        );
    }

    #[test]
    fn single_transaction_rollback_discards_writes_and_shadowing_deletes() {
        let mut store = create_manual_store(1_000);
        store
            .set("keep", b"orig-keep".to_vec(), SetOptions::default())
            .expect("set keep should succeed");
        store
            .set("remove_in_tx", b"orig-remove".to_vec(), SetOptions::default())
            .expect("set remove_in_tx should succeed");

        store.begin();
        store
            .delete("remove_in_tx")
            .expect("shadowing delete should succeed");
        store
            .set("keep", b"tx-keep".to_vec(), SetOptions::default())
            .expect("tx overwrite should succeed");
        store
            .set("temp", b"tx-temp".to_vec(), SetOptions::default())
            .expect("tx insert should succeed");

        assert_eq!(store.get("remove_in_tx"), Ok(None));
        assert_eq!(store.len(), 2);

        store.rollback().expect("rollback should succeed");
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.len(), 2);
        assert_eq!(
            store
                .get("keep")
                .expect("get should succeed")
                .expect("keep should be restored")
                .value,
            b"orig-keep"
        );
        assert_eq!(
            store
                .get("remove_in_tx")
                .expect("get should succeed")
                .expect("deleted key should be restored")
                .value,
            b"orig-remove"
        );
        assert_eq!(store.get("temp"), Ok(None));
    }

    #[test]
    fn nested_depth_two_inner_commit_then_outer_rollback_discards_all() {
        let mut store = create_manual_store(1_000);
        store
            .set("account", b"100".to_vec(), SetOptions::default())
            .expect("base set should succeed");

        store.begin();
        assert_eq!(store.tx_depth(), 1);
        store
            .set("outer_key", b"outer".to_vec(), SetOptions::default())
            .expect("outer set should succeed");

        store.begin();
        assert_eq!(store.tx_depth(), 2);
        store
            .set("account", b"200".to_vec(), SetOptions::default())
            .expect("inner overwrite should succeed");
        store
            .set("inner_key", b"inner".to_vec(), SetOptions::default())
            .expect("inner set should succeed");

        store.commit().expect("inner commit should succeed");
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(
            store
                .get("account")
                .expect("get should succeed")
                .expect("inner commit should be visible in outer tx")
                .value,
            b"200"
        );
        assert!(store.get("inner_key").expect("get should succeed").is_some());

        store.rollback().expect("outer rollback should succeed");
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.len(), 1);
        assert_eq!(
            store
                .get("account")
                .expect("get should succeed")
                .expect("base account should remain untouched")
                .value,
            b"100"
        );
        assert_eq!(store.get("outer_key"), Ok(None));
        assert_eq!(store.get("inner_key"), Ok(None));
    }

    #[test]
    fn nested_depth_two_inner_rollback_then_outer_commit_preserves_outer_only() {
        let mut store = create_manual_store(1_000);

        store.begin();
        store
            .set("shared", b"outer".to_vec(), SetOptions::default())
            .expect("outer set should succeed");

        store.begin();
        store
            .set("shared", b"inner".to_vec(), SetOptions::default())
            .expect("inner overwrite should succeed");
        store
            .set("aborted", b"discard".to_vec(), SetOptions::default())
            .expect("inner set should succeed");

        store.rollback().expect("inner rollback should succeed");
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(
            store
                .get("shared")
                .expect("get should succeed")
                .expect("outer value should be restored")
                .value,
            b"outer"
        );
        assert_eq!(store.get("aborted"), Ok(None));

        store.commit().expect("outer commit should succeed");
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.len(), 1);
        assert_eq!(
            store
                .get("shared")
                .expect("get should succeed")
                .expect("outer value should persist")
                .value,
            b"outer"
        );
        assert_eq!(store.get("aborted"), Ok(None));
    }

    #[test]
    fn nested_depth_three_full_commit_propagates_writes_and_deletes() {
        let mut store = create_manual_store(1_000);
        store
            .set("keep", b"base".to_vec(), SetOptions::default())
            .expect("set keep should succeed");
        store
            .set("drop_l2", b"base".to_vec(), SetOptions::default())
            .expect("set drop_l2 should succeed");
        store
            .set("drop_l3", b"base".to_vec(), SetOptions::default())
            .expect("set drop_l3 should succeed");

        store.begin();
        store
            .set("l1", b"v1".to_vec(), SetOptions::default())
            .expect("l1 set should succeed");

        store.begin();
        store.delete("drop_l2").expect("l2 delete should succeed");
        store
            .set("l1", b"v2".to_vec(), SetOptions::default())
            .expect("l2 overwrite should succeed");

        store.begin();
        assert_eq!(store.tx_depth(), 3);
        store.delete("drop_l3").expect("l3 delete should succeed");
        store
            .set("l3", b"deep".to_vec(), SetOptions::default())
            .expect("l3 set should succeed");

        assert_eq!(store.len(), 3);
        assert!(!store.is_empty());

        store.commit().expect("l3 commit should succeed");
        assert_eq!(store.tx_depth(), 2);

        store.commit().expect("l2 commit should succeed");
        assert_eq!(store.tx_depth(), 1);

        store.commit().expect("l1 commit should succeed");
        assert_eq!(store.tx_depth(), 0);

        assert_eq!(store.len(), 3);
        assert_eq!(store.get("drop_l2"), Ok(None));
        assert_eq!(store.get("drop_l3"), Ok(None));
        assert_eq!(
            store
                .get("keep")
                .expect("get keep should succeed")
                .expect("keep should exist")
                .value,
            b"base"
        );

        let l1_entry = store
            .get("l1")
            .expect("get l1 should succeed")
            .expect("l1 should exist");
        assert_eq!(l1_entry.value, b"v2");
        assert_eq!(l1_entry.meta.version, 2);

        let l3_entry = store
            .get("l3")
            .expect("get l3 should succeed")
            .expect("l3 should exist");
        assert_eq!(l3_entry.value, b"deep");
        assert_eq!(l3_entry.meta.version, 1);
    }
}

mod clock_and_errors {
    use super::*;

    #[test]
    fn system_clock_returns_positive_epoch_millis_and_works_with_store() {
        let clock = SystemClock::default();
        assert!(clock.now_ms() > 0);

        let mut store = KvStore::new(SystemClock);
        assert!(store.clock().now_ms() > 0);

        store
            .set("health", b"ok".to_vec(), SetOptions::default())
            .expect("set with SystemClock should succeed");
        assert_eq!(
            store
                .get("health")
                .expect("get should succeed")
                .expect("entry should exist")
                .value,
            b"ok"
        );
    }

    #[test]
    fn manual_clock_supports_set_and_saturating_advance() {
        let clock = ManualClock::new(10);
        assert_eq!(clock.now_ms(), 10);

        clock.advance(25);
        assert_eq!(clock.now_ms(), 35);

        clock.set(u64::MAX - 5);
        assert_eq!(clock.now_ms(), u64::MAX - 5);

        clock.advance(100);
        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn store_error_display_formats_all_variants_and_implements_error() {
        let variants = [
            StoreError::EmptyKey,
            StoreError::NoActiveTransaction,
            StoreError::VersionMismatch {
                key: "order:1".to_string(),
                expected: 3,
                actual: Some(2),
            },
            StoreError::VersionMismatch {
                key: "order:2".to_string(),
                expected: 1,
                actual: None,
            },
            StoreError::KeyAlreadyExists {
                key: "dup".to_string(),
            },
            StoreError::KeyNotFound {
                key: "ghost".to_string(),
            },
        ];

        for err in &variants {
            let error_ref: &dyn std::error::Error = err;
            let message = error_ref.to_string();
            assert!(!message.trim().is_empty());
        }

        assert!(variants[2].to_string().contains("order:1"));
        assert!(variants[3].to_string().contains("order:2"));
        assert!(variants[4].to_string().contains("dup"));
        assert!(variants[5].to_string().contains("ghost"));
    }
}
