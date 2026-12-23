use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

fn new_manual_store(initial_ms: u64) -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(initial_ms))
}

mod basic_operations {
    use super::*;

    #[test]
    fn set_get_overwrite_and_delete_lifecycle() {
        let mut store = new_manual_store(1_000);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("alpha"), Ok(None));

        let created_meta = store
            .set("alpha", b"first".to_vec(), SetOptions::default())
            .expect("initial set should succeed");
        assert_eq!(
            created_meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None,
            }
        );
        assert!(!store.is_empty());
        assert_eq!(store.len(), 1);

        let fetched = store
            .get("alpha")
            .expect("get should succeed")
            .expect("entry should exist");
        assert_eq!(
            fetched,
            Entry {
                key: "alpha".to_string(),
                value: b"first".to_vec(),
                meta: created_meta,
            }
        );

        let updated_meta = store
            .set("alpha", b"second".to_vec(), SetOptions::default())
            .expect("overwrite should succeed");
        assert_eq!(updated_meta.version, 2);
        assert_eq!(store.len(), 1);

        let updated_entry = store
            .get("alpha")
            .expect("get should succeed")
            .expect("entry should still exist");
        assert_eq!(updated_entry.value, b"second".to_vec());
        assert_eq!(updated_entry.meta.version, 2);

        assert_eq!(store.delete("alpha"), Ok(true));
        assert_eq!(store.delete("alpha"), Ok(false));
        assert_eq!(store.get("alpha"), Ok(None));
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn recreating_deleted_key_resets_version_to_one() {
        let mut store = new_manual_store(500);

        store
            .set("counter", b"1".to_vec(), SetOptions::default())
            .expect("first set");
        store
            .set("counter", b"2".to_vec(), SetOptions::default())
            .expect("second set");
        assert_eq!(store.delete("counter"), Ok(true));

        let recreated_meta = store
            .set("counter", b"3".to_vec(), SetOptions::default())
            .expect("recreate after delete");
        assert_eq!(recreated_meta.version, 1);
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn rejects_empty_key_for_point_operations() {
        let mut store = new_manual_store(0);

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set("", b"v".to_vec(), SetOptions::default()),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    }

    #[test]
    fn empty_key_check_takes_precedence_over_set_options() {
        let mut store = new_manual_store(0);
        let options = SetOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..SetOptions::default()
        };

        assert_eq!(
            store.set("", b"v".to_vec(), options),
            Err(StoreError::EmptyKey)
        );
    }
}

mod ttl_expiration {
    use super::*;

    #[test]
    fn entry_is_live_before_boundary_and_expired_at_boundary() {
        let mut store = new_manual_store(1_000);
        let options = SetOptions {
            ttl_ms: Some(500),
            ..SetOptions::default()
        };

        let meta = store
            .set("session", b"tok".to_vec(), options)
            .expect("set with ttl");
        assert_eq!(meta.expires_at_ms, Some(1_500));

        store.clock().set(1_499);
        assert!(store.get("session").expect("get before expiry").is_some());
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        store.clock().set(1_500);
        assert_eq!(store.get("session"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("session"), Ok(false));
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = new_manual_store(2_000);
        let options = SetOptions {
            ttl_ms: Some(0),
            ..SetOptions::default()
        };

        let meta = store
            .set("ephemeral", b"gone".to_vec(), options)
            .expect("set with zero ttl");
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, Some(2_000));

        assert_eq!(store.get("ephemeral"), Ok(None));
        assert!(store.is_empty());
    }

    #[test]
    fn recreating_expired_key_resets_version_to_one() {
        let mut store = new_manual_store(100);
        store
            .set(
                "token",
                b"v1".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..SetOptions::default()
                },
            )
            .expect("v1");
        store
            .set(
                "token",
                b"v2".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..SetOptions::default()
                },
            )
            .expect("v2");

        store.clock().advance(50);
        assert_eq!(store.get("token"), Ok(None));

        let recreated_meta = store
            .set("token", b"fresh".to_vec(), SetOptions::default())
            .expect("recreate expired key");
        assert_eq!(recreated_meta.version, 1);
        assert_eq!(recreated_meta.expires_at_ms, None);
    }

    #[test]
    fn purge_expired_removes_expired_base_entries_and_returns_count() {
        let mut store = new_manual_store(100);
        store
            .set(
                "short",
                b"1".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..SetOptions::default()
                },
            )
            .expect("short");
        store
            .set(
                "medium",
                b"2".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..SetOptions::default()
                },
            )
            .expect("medium");
        store
            .set("permanent", b"3".to_vec(), SetOptions::default())
            .expect("permanent");

        store.clock().advance(20);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 2);

        store.clock().advance(30);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.len(), 1);
        assert!(store.get("permanent").expect("get permanent").is_some());
    }

    #[test]
    fn purge_expired_inside_transaction_only_purges_innermost_layer_without_resurrecting_base() {
        let mut store = new_manual_store(100);
        store
            .set(
                "base_expired",
                b"b".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..SetOptions::default()
                },
            )
            .expect("base_expired");
        store
            .set("base_live", b"orig".to_vec(), SetOptions::default())
            .expect("base_live");

        store.begin();
        store
            .set(
                "tx_only",
                b"t".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..SetOptions::default()
                },
            )
            .expect("tx_only");
        store
            .set(
                "base_live",
                b"overwritten".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..SetOptions::default()
                },
            )
            .expect("overwrite base_live");

        store.clock().advance(10);

        // Purges tx_only and base_live from the innermost transaction layer, not base_expired.
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);

        // base_live must stay absent in this transaction (not resurrect from base).
        assert_eq!(store.get("base_live"), Ok(None));

        store.rollback().expect("rollback");

        // After rollback, base_live is restored and base_expired is still unpurged in base.
        assert_eq!(
            store.get("base_live").expect("get").expect("live").value,
            b"orig".to_vec()
        );
        assert_eq!(store.purge_expired(), 1);
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn only_if_absent_succeeds_on_absent_and_expired_keys_and_fails_on_live_key() {
        let mut store = new_manual_store(0);
        let absent_opts = SetOptions {
            only_if_absent: true,
            ttl_ms: Some(100),
            ..SetOptions::default()
        };

        let meta = store
            .set("k", b"v1".to_vec(), absent_opts.clone())
            .expect("create absent key");
        assert_eq!(meta.version, 1);

        let err = store
            .set("k", b"v2".to_vec(), absent_opts.clone())
            .expect_err("must fail when live");
        assert_eq!(
            err,
            StoreError::KeyAlreadyExists {
                key: "k".to_string(),
            }
        );
        assert_eq!(
            store.get("k").expect("get").expect("live").value,
            b"v1".to_vec()
        );

        store.clock().advance(100);
        let recreated = store
            .set("k", b"v3".to_vec(), absent_opts)
            .expect("expired key counts as absent");
        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn only_if_present_succeeds_on_live_key_and_fails_on_absent_or_expired_key() {
        let mut store = new_manual_store(0);
        let present_opts = SetOptions {
            only_if_present: true,
            ..SetOptions::default()
        };

        assert_eq!(
            store.set("k", b"v1".to_vec(), present_opts.clone()),
            Err(StoreError::KeyNotFound {
                key: "k".to_string(),
            })
        );

        store
            .set(
                "k",
                b"v1".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..SetOptions::default()
                },
            )
            .expect("seed key");

        let updated = store
            .set("k", b"v2".to_vec(), present_opts.clone())
            .expect("update live key");
        assert_eq!(updated.version, 2);

        store
            .set(
                "k",
                b"v3".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..SetOptions::default()
                },
            )
            .expect("set short ttl");
        store.clock().advance(10);

        assert_eq!(
            store.set("k", b"v4".to_vec(), present_opts),
            Err(StoreError::KeyNotFound {
                key: "k".to_string(),
            })
        );
    }

    #[test]
    fn expected_version_checks_live_absent_and_expired_keys() {
        let mut store = new_manual_store(0);

        assert_eq!(
            store.set(
                "k",
                b"v1".to_vec(),
                SetOptions {
                    expected_version: Some(1),
                    ..SetOptions::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None,
            })
        );

        store
            .set(
                "k",
                b"v1".to_vec(),
                SetOptions {
                    ttl_ms: Some(25),
                    ..SetOptions::default()
                },
            )
            .expect("create");

        assert_eq!(
            store.set(
                "k",
                b"bad".to_vec(),
                SetOptions {
                    expected_version: Some(2),
                    ..SetOptions::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(
            store.get("k").expect("get").expect("unchanged").value,
            b"v1".to_vec()
        );

        let updated = store
            .set(
                "k",
                b"v2".to_vec(),
                SetOptions {
                    expected_version: Some(1),
                    ttl_ms: Some(25),
                    ..SetOptions::default()
                },
            )
            .expect("matching version update");
        assert_eq!(updated.version, 2);

        store.clock().advance(25);
        assert_eq!(
            store.set(
                "k",
                b"v3".to_vec(),
                SetOptions {
                    expected_version: Some(2),
                    ..SetOptions::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 2,
                actual: None,
            })
        );
    }

    #[test]
    fn combined_options_follow_spec_validation_order() {
        let mut store = new_manual_store(0);
        let both_flags = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(99),
            ..SetOptions::default()
        };

        assert_eq!(
            store.set("k", b"v".to_vec(), both_flags.clone()),
            Err(StoreError::KeyNotFound {
                key: "k".to_string(),
            })
        );

        store
            .set("k", b"v1".to_vec(), SetOptions::default())
            .expect("create");

        assert_eq!(
            store.set("k", b"v2".to_vec(), both_flags),
            Err(StoreError::KeyAlreadyExists {
                key: "k".to_string(),
            })
        );
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn delete_if_version_handles_match_mismatch_absent_and_expired() {
        let mut store = new_manual_store(0);

        assert_eq!(
            store.delete_if_version("missing", 1),
            Err(StoreError::VersionMismatch {
                key: "missing".to_string(),
                expected: 1,
                actual: None,
            })
        );

        store
            .set("item", b"v1".to_vec(), SetOptions::default())
            .expect("v1");
        store
            .set("item", b"v2".to_vec(), SetOptions::default())
            .expect("v2");

        assert_eq!(
            store.delete_if_version("item", 1),
            Err(StoreError::VersionMismatch {
                key: "item".to_string(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert!(store.get("item").expect("get").is_some());

        assert_eq!(store.delete_if_version("item", 2), Ok(true));
        assert_eq!(store.get("item"), Ok(None));

        store
            .set(
                "expiring",
                b"v1".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..SetOptions::default()
                },
            )
            .expect("expiring");
        store.clock().advance(10);

        assert_eq!(
            store.delete_if_version("expiring", 1),
            Err(StoreError::VersionMismatch {
                key: "expiring".to_string(),
                expected: 1,
                actual: None,
            })
        );
    }
}

mod prefix_scans {
    use super::*;

    #[test]
    fn scan_prefix_orders_lexicographically_and_respects_prefix_and_limit() {
        let mut store = new_manual_store(0);
        for key in ["user:3", "admin:1", "user:1", "user:2", "other"] {
            store
                .set(key, key.as_bytes().to_vec(), SetOptions::default())
                .expect("seed");
        }

        let all_keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(all_keys, vec!["admin:1", "other", "user:1", "user:2", "user:3"]);

        let user_keys: Vec<String> = store
            .scan_prefix("user:", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(user_keys, vec!["user:1", "user:2", "user:3"]);

        let limited_keys: Vec<String> = store
            .scan_prefix("user:", Some(2))
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(limited_keys, vec!["user:1", "user:2"]);

        assert!(store.scan_prefix("user:", Some(0)).is_empty());
        assert!(store.scan_prefix("missing:", None).is_empty());
    }

    #[test]
    fn scan_prefix_excludes_expired_and_reflects_uncommitted_transactions_without_duplicates() {
        let mut store = new_manual_store(0);
        store
            .set("app:a", b"base_a".to_vec(), SetOptions::default())
            .expect("app:a");
        store
            .set("app:b", b"base_b".to_vec(), SetOptions::default())
            .expect("app:b");
        store
            .set(
                "app:expired",
                b"old".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..SetOptions::default()
                },
            )
            .expect("app:expired");

        store.begin();
        store
            .set("app:b", b"tx1_b".to_vec(), SetOptions::default())
            .expect("update app:b");
        store
            .set("app:c", b"tx1_c".to_vec(), SetOptions::default())
            .expect("insert app:c");

        store.begin();
        assert_eq!(store.delete("app:a"), Ok(true));
        store
            .set("app:b", b"tx2_b".to_vec(), SetOptions::default())
            .expect("update app:b again");
        store
            .set("app:d", b"tx2_d".to_vec(), SetOptions::default())
            .expect("insert app:d");

        store.clock().advance(10);

        let entries = store.scan_prefix("app:", None);
        let summary: Vec<(String, Vec<u8>, u64)> = entries
            .into_iter()
            .map(|entry| (entry.key, entry.value, entry.meta.version))
            .collect();

        assert_eq!(
            summary,
            vec![
                ("app:b".to_string(), b"tx2_b".to_vec(), 3),
                ("app:c".to_string(), b"tx1_c".to_vec(), 1),
                ("app:d".to_string(), b"tx2_d".to_vec(), 1),
            ]
        );
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_without_active_transaction_return_error() {
        let mut store = new_manual_store(0);

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn single_transaction_read_your_writes_shadowing_delete_and_commit() {
        let mut store = new_manual_store(0);
        store
            .set("a", b"1".to_vec(), SetOptions::default())
            .expect("a");
        store
            .set("b", b"2".to_vec(), SetOptions::default())
            .expect("b");

        store.begin();
        assert_eq!(store.tx_depth(), 1);

        store
            .set("a", b"1_updated".to_vec(), SetOptions::default())
            .expect("update a");
        assert_eq!(store.delete("b"), Ok(true));
        store
            .set("c", b"3".to_vec(), SetOptions::default())
            .expect("insert c");

        assert_eq!(store.len(), 2);
        assert_eq!(
            store.get("a").expect("get a").expect("live").value,
            b"1_updated".to_vec()
        );
        assert_eq!(store.get("b"), Ok(None));
        assert_eq!(
            store.get("c").expect("get c").expect("live").value,
            b"3".to_vec()
        );

        store.commit().expect("commit");
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.len(), 2);
        assert_eq!(
            store.get("a").expect("get a").expect("live").value,
            b"1_updated".to_vec()
        );
        assert_eq!(store.get("b"), Ok(None));
        assert_eq!(
            store.get("c").expect("get c").expect("live").value,
            b"3".to_vec()
        );
    }

    #[test]
    fn inner_commit_followed_by_outer_rollback_discards_all_changes() {
        let mut store = new_manual_store(0);
        store
            .set("k", b"base".to_vec(), SetOptions::default())
            .expect("base");

        store.begin();
        store
            .set("outer", b"1".to_vec(), SetOptions::default())
            .expect("outer");

        store.begin();
        assert_eq!(store.tx_depth(), 2);
        store
            .set("k", b"inner".to_vec(), SetOptions::default())
            .expect("inner overwrite");
        store
            .set("inner_only", b"2".to_vec(), SetOptions::default())
            .expect("inner_only");
        store.commit().expect("commit inner into outer");

        assert_eq!(store.tx_depth(), 1);
        assert_eq!(
            store.get("k").expect("get k").expect("live").value,
            b"inner".to_vec()
        );
        assert!(store.get("inner_only").expect("get inner_only").is_some());

        store.rollback().expect("rollback outer");
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(
            store.get("k").expect("get k").expect("restored").value,
            b"base".to_vec()
        );
        assert_eq!(store.get("outer"), Ok(None));
        assert_eq!(store.get("inner_only"), Ok(None));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn inner_rollback_followed_by_outer_commit_preserves_outer_changes_only() {
        let mut store = new_manual_store(0);
        store
            .set("keep", b"base".to_vec(), SetOptions::default())
            .expect("keep");

        store.begin();
        store
            .set("outer", b"yes".to_vec(), SetOptions::default())
            .expect("outer");

        store.begin();
        assert_eq!(store.delete("keep"), Ok(true));
        store
            .set("outer", b"overwritten".to_vec(), SetOptions::default())
            .expect("overwrite outer");
        store
            .set("discard", b"no".to_vec(), SetOptions::default())
            .expect("discard");
        store.rollback().expect("rollback inner");

        assert_eq!(store.tx_depth(), 1);
        assert_eq!(
            store.get("keep").expect("get keep").expect("live").value,
            b"base".to_vec()
        );
        assert_eq!(
            store.get("outer").expect("get outer").expect("live").value,
            b"yes".to_vec()
        );
        assert_eq!(store.get("discard"), Ok(None));

        store.commit().expect("commit outer");
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.len(), 2);
        assert_eq!(
            store.get("outer").expect("get outer").expect("live").value,
            b"yes".to_vec()
        );
    }

    #[test]
    fn three_level_nested_transaction_full_commit_propagates_writes_and_deletes() {
        let mut store = new_manual_store(0);
        store
            .set("base_delete", b"v0".to_vec(), SetOptions::default())
            .expect("base_delete");
        store
            .set("base_update", b"v0".to_vec(), SetOptions::default())
            .expect("base_update");

        store.begin();
        store
            .set("level1", b"l1".to_vec(), SetOptions::default())
            .expect("level1");

        store.begin();
        store
            .set("base_update", b"l2".to_vec(), SetOptions::default())
            .expect("level2 update");

        store.begin();
        assert_eq!(store.tx_depth(), 3);
        assert_eq!(store.delete("base_delete"), Ok(true));
        store
            .set("level3", b"l3".to_vec(), SetOptions::default())
            .expect("level3");

        store.commit().expect("commit level 3");
        assert_eq!(store.tx_depth(), 2);
        store.commit().expect("commit level 2");
        assert_eq!(store.tx_depth(), 1);
        store.commit().expect("commit level 1");
        assert_eq!(store.tx_depth(), 0);

        assert_eq!(store.get("base_delete"), Ok(None));
        assert_eq!(
            store
                .get("base_update")
                .expect("get")
                .expect("live")
                .value,
            b"l2".to_vec()
        );
        assert_eq!(
            store.get("level1").expect("get").expect("live").value,
            b"l1".to_vec()
        );
        assert_eq!(
            store.get("level3").expect("get").expect("live").value,
            b"l3".to_vec()
        );
        assert_eq!(store.len(), 3);
    }
}

mod clock_and_errors {
    use super::*;

    #[test]
    fn system_clock_returns_positive_epoch_milliseconds() {
        let store = KvStore::new(SystemClock);
        assert!(store.clock().now_ms() > 0);
    }

    #[test]
    fn manual_clock_saturates_on_advance_overflow() {
        let clock = ManualClock::new(u64::MAX - 5);
        clock.advance(100);
        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn store_error_display_messages_are_clear_and_non_empty() {
        let empty = StoreError::EmptyKey.to_string();
        assert!(empty.contains("empty"));

        let no_tx = StoreError::NoActiveTransaction.to_string();
        assert!(no_tx.contains("transaction"));

        let mismatch_some = StoreError::VersionMismatch {
            key: "alpha".to_string(),
            expected: 3,
            actual: Some(2),
        }
        .to_string();
        assert!(mismatch_some.contains("alpha"));
        assert!(mismatch_some.contains("3"));
        assert!(mismatch_some.contains("2"));

        let mismatch_none = StoreError::VersionMismatch {
            key: "beta".to_string(),
            expected: 1,
            actual: None,
        }
        .to_string();
        assert!(mismatch_none.contains("beta"));
        assert!(mismatch_none.contains("1"));

        let exists = StoreError::KeyAlreadyExists {
            key: "gamma".to_string(),
        }
        .to_string();
        assert!(exists.contains("gamma"));

        let not_found = StoreError::KeyNotFound {
            key: "delta".to_string(),
        }
        .to_string();
        assert!(not_found.contains("delta"));
    }
}
