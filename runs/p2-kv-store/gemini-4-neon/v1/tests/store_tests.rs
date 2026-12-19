use std::error::Error;

use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

fn make_store(initial_ms: u64) -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(initial_ms))
}

mod basic_operations {
    use super::*;

    #[test]
    fn set_get_and_overwrite_increments_version() {
        let mut store = make_store(1_000);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("alpha").unwrap(), None);

        let meta1 = store
            .set("alpha", b"first".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(
            meta1,
            EntryMeta {
                version: 1,
                expires_at_ms: None,
            }
        );

        let entry1 = store.get("alpha").unwrap().unwrap();
        assert_eq!(
            entry1,
            Entry {
                key: "alpha".to_string(),
                value: b"first".to_vec(),
                meta: meta1,
            }
        );

        let meta2 = store
            .set("alpha", b"second".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(meta2.version, 2);
        assert_eq!(store.get("alpha").unwrap().unwrap().value, b"second");
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
    }

    #[test]
    fn delete_live_and_absent_keys() {
        let mut store = make_store(1_000);
        assert_eq!(store.delete("missing").unwrap(), false);

        store
            .set("k1", b"v1".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(store.delete("k1").unwrap(), true);
        assert_eq!(store.delete("k1").unwrap(), false);
        assert_eq!(store.get("k1").unwrap(), None);
        assert!(store.is_empty());

        let meta = store
            .set("k1", b"v2".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(meta.version, 1);
    }

    #[test]
    fn empty_key_rejected_across_operations() {
        let mut store = make_store(1_000);

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set("", b"v".to_vec(), SetOptions::default()),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    }

    #[test]
    fn supports_binary_and_empty_values() {
        let mut store = make_store(1_000);
        let raw_bytes = vec![0u8, 255, 1, 127, 0];

        store
            .set("bin", raw_bytes.clone(), SetOptions::default())
            .unwrap();
        store.set("empty", Vec::new(), SetOptions::default()).unwrap();

        assert_eq!(store.get("bin").unwrap().unwrap().value, raw_bytes);
        assert_eq!(store.get("empty").unwrap().unwrap().value, Vec::<u8>::new());
        assert_eq!(store.len(), 2);
    }
}

mod ttl_and_expiration {
    use super::*;

    #[test]
    fn expires_at_exact_boundary_and_invisible_everywhere() {
        let mut store = make_store(1_000);
        let meta = store
            .set(
                "session",
                b"token".to_vec(),
                SetOptions {
                    ttl_ms: Some(500),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(meta.expires_at_ms, Some(1_500));

        store.clock().set(1_499);
        assert!(store.get("session").unwrap().is_some());
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
        assert_eq!(store.scan_prefix("", None).len(), 1);

        store.clock().set(1_500);
        assert_eq!(store.get("session").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.delete("session").unwrap(), false);
        assert_eq!(
            store.delete_if_version("session", 1),
            Err(StoreError::VersionMismatch {
                key: "session".to_string(),
                expected: 1,
                actual: None,
            })
        );
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = make_store(2_000);
        let meta = store
            .set(
                "instant",
                b"gone".to_vec(),
                SetOptions {
                    ttl_ms: Some(0),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: Some(2_000),
            }
        );

        assert_eq!(store.get("instant").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.purge_expired(), 1);
    }

    #[test]
    fn recreating_expired_key_resets_version_to_one() {
        let mut store = make_store(100);
        store
            .set(
                "k",
                b"v1".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..Default::default()
                },
            )
            .unwrap();
        let meta2 = store
            .set(
                "k",
                b"v2".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(meta2.version, 2);

        store.clock().advance(50);
        assert_eq!(store.get("k").unwrap(), None);

        let meta3 = store
            .set("k", b"v3".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(meta3.version, 1);
        assert_eq!(meta3.expires_at_ms, None);
    }

    #[test]
    fn ttl_and_manual_clock_saturate_without_overflow() {
        let mut store = make_store(u64::MAX - 10);
        let meta = store
            .set(
                "max",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert!(store.get("max").unwrap().is_some());

        store.clock().advance(50);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert_eq!(store.get("max").unwrap(), None);
    }

    #[test]
    fn purge_expired_handles_base_and_innermost_transaction_layer() {
        let mut store = make_store(1_000);
        store
            .set(
                "base_short",
                b"1".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "base_long",
                b"2".to_vec(),
                SetOptions {
                    ttl_ms: Some(500),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set("base_forever", b"3".to_vec(), SetOptions::default())
            .unwrap();

        store.clock().advance(200);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 2);

        store.begin();
        store
            .set(
                "tx_short",
                b"a".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "tx_long",
                b"b".to_vec(),
                SetOptions {
                    ttl_ms: Some(1_000),
                    ..Default::default()
                },
            )
            .unwrap();
        store.delete("base_forever").unwrap();

        store.clock().advance(400);
        // base_long also expired, but purge_expired inside tx only purges innermost tx layer.
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        // Tombstone for base_forever must still be intact.
        assert_eq!(store.get("base_forever").unwrap(), None);
        assert!(store.get("tx_long").unwrap().is_some());

        store.rollback().unwrap();
        // Now back at tx_depth == 0: base_long is expired in base and base_forever is still live.
        assert_eq!(store.purge_expired(), 1);
        assert!(store.get("base_forever").unwrap().is_some());
        assert_eq!(store.len(), 1);
    }
}

mod conditional_writes_and_deletes {
    use super::*;

    #[test]
    fn only_if_absent_on_absent_live_and_expired() {
        let mut store = make_store(1_000);
        let opts = SetOptions {
            ttl_ms: Some(100),
            only_if_absent: true,
            ..Default::default()
        };

        let meta1 = store.set("k", b"v1".to_vec(), opts.clone()).unwrap();
        assert_eq!(meta1.version, 1);

        let err = store.set("k", b"v2".to_vec(), opts.clone()).unwrap_err();
        assert_eq!(err, StoreError::KeyAlreadyExists { key: "k".into() });
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");

        store.clock().advance(100);
        let meta2 = store.set("k", b"v3".to_vec(), opts).unwrap();
        assert_eq!(meta2.version, 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v3");
    }

    #[test]
    fn only_if_present_on_absent_live_and_expired() {
        let mut store = make_store(1_000);
        let present_opts = SetOptions {
            only_if_present: true,
            ..Default::default()
        };

        assert_eq!(
            store.set("k", b"v1".to_vec(), present_opts.clone()),
            Err(StoreError::KeyNotFound { key: "k".into() })
        );

        store
            .set(
                "k",
                b"v1".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..Default::default()
                },
            )
            .unwrap();

        let meta2 = store.set("k", b"v2".to_vec(), present_opts.clone()).unwrap();
        assert_eq!(meta2.version, 2);

        store
            .set(
                "k",
                b"v3".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    only_if_present: true,
                    ..Default::default()
                },
            )
            .unwrap();

        store.clock().advance(50);
        assert_eq!(
            store.set("k", b"v4".to_vec(), present_opts),
            Err(StoreError::KeyNotFound { key: "k".into() })
        );
    }

    #[test]
    fn expected_version_on_matching_mismatched_absent_and_expired() {
        let mut store = make_store(1_000);

        assert_eq!(
            store.set(
                "k",
                b"v1".to_vec(),
                SetOptions {
                    expected_version: Some(1),
                    ..Default::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "k".into(),
                expected: 1,
                actual: None,
            })
        );

        store
            .set(
                "k",
                b"v1".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..Default::default()
                },
            )
            .unwrap();

        assert_eq!(
            store.set(
                "k",
                b"v2".to_vec(),
                SetOptions {
                    expected_version: Some(2),
                    ..Default::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "k".into(),
                expected: 2,
                actual: Some(1),
            })
        );

        let meta2 = store
            .set(
                "k",
                b"v2".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    expected_version: Some(1),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(meta2.version, 2);

        store.clock().advance(100);
        assert_eq!(
            store.set(
                "k",
                b"v3".to_vec(),
                SetOptions {
                    expected_version: Some(2),
                    ..Default::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "k".into(),
                expected: 2,
                actual: None,
            })
        );
    }

    #[test]
    fn combined_options_follow_validation_order_without_mutating() {
        let mut store = make_store(1_000);
        let both = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(99),
            ttl_ms: None,
        };

        // Absent key: only_if_absent passes, only_if_present fails before expected_version.
        assert_eq!(
            store.set("k", b"v1".to_vec(), both.clone()),
            Err(StoreError::KeyNotFound { key: "k".into() })
        );
        assert!(store.is_empty());

        store
            .set("k", b"v1".to_vec(), SetOptions::default())
            .unwrap();

        // Live key: only_if_absent fails first.
        assert_eq!(
            store.set("k", b"v2".to_vec(), both),
            Err(StoreError::KeyAlreadyExists { key: "k".into() })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");
        assert_eq!(store.get("k").unwrap().unwrap().meta.version, 1);

        // Empty key fails before any option checks.
        assert_eq!(
            store.set(
                "",
                b"v".to_vec(),
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(1),
                    ..Default::default()
                },
            ),
            Err(StoreError::EmptyKey)
        );
    }

    #[test]
    fn delete_if_version_handles_matching_mismatched_absent_and_expired() {
        let mut store = make_store(1_000);

        assert_eq!(
            store.delete_if_version("missing", 1),
            Err(StoreError::VersionMismatch {
                key: "missing".into(),
                expected: 1,
                actual: None,
            })
        );

        store
            .set("k", b"v1".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("k", b"v2".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(
            store.delete_if_version("k", 1),
            Err(StoreError::VersionMismatch {
                key: "k".into(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert!(store.get("k").unwrap().is_some());

        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert_eq!(store.get("k").unwrap(), None);

        store
            .set(
                "exp",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store.clock().advance(10);
        assert_eq!(
            store.delete_if_version("exp", 1),
            Err(StoreError::VersionMismatch {
                key: "exp".into(),
                expected: 1,
                actual: None,
            })
        );
    }
}

mod prefix_scans {
    use super::*;

    #[test]
    fn scan_empty_and_specific_prefix_in_lexicographical_order() {
        let mut store = make_store(1_000);
        for key in ["user:3", "order:1", "user:1", "user:2", "item:1"] {
            store
                .set(key, key.as_bytes().to_vec(), SetOptions::default())
                .unwrap();
        }

        let all_keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(
            all_keys,
            vec!["item:1", "order:1", "user:1", "user:2", "user:3"]
        );

        let user_keys: Vec<String> = store
            .scan_prefix("user:", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(user_keys, vec!["user:1", "user:2", "user:3"]);

        assert!(store.scan_prefix("none:", None).is_empty());
    }

    #[test]
    fn scan_respects_limit_zero_and_n() {
        let mut store = make_store(1_000);
        for key in ["a:1", "a:2", "a:3", "a:4"] {
            store
                .set(key, b"v".to_vec(), SetOptions::default())
                .unwrap();
        }

        assert!(store.scan_prefix("a:", Some(0)).is_empty());

        let limited: Vec<String> = store
            .scan_prefix("a:", Some(2))
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(limited, vec!["a:1", "a:2"]);

        let oversized: Vec<String> = store
            .scan_prefix("a:", Some(10))
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(oversized, vec!["a:1", "a:2", "a:3", "a:4"]);
    }

    #[test]
    fn scan_excludes_expired_and_reflects_uncommitted_tx_changes() {
        let mut store = make_store(1_000);
        store
            .set("p:1", b"base1".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("p:2", b"base2".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set(
                "p:3",
                b"expiring".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set("p:4", b"base4".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("p:2", b"tx2".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("p:4").unwrap();
        store
            .set("p:0", b"tx0".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set(
                "p:5",
                b"tx_exp".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..Default::default()
                },
            )
            .unwrap();

        store.clock().advance(50);

        let results = store.scan_prefix("p:", None);
        let pairs: Vec<(String, Vec<u8>)> = results
            .into_iter()
            .map(|e| (e.key, e.value))
            .collect();
        assert_eq!(
            pairs,
            vec![
                ("p:0".into(), b"tx0".to_vec()),
                ("p:1".into(), b"base1".to_vec()),
                ("p:2".into(), b"tx2".to_vec()),
            ]
        );

        let limited: Vec<String> = store
            .scan_prefix("p:", Some(2))
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(limited, vec!["p:0", "p:1"]);
    }
}

mod nested_transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_without_active_tx_fail() {
        let mut store = make_store(1_000);
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn single_level_read_your_writes_commit_and_rollback() {
        let mut store = make_store(1_000);
        store
            .set("k1", b"base".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        assert_eq!(store.tx_depth(), 1);
        let meta = store
            .set("k1", b"tx_val".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(meta.version, 2);
        store
            .set("k2", b"new_val".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(store.get("k1").unwrap().unwrap().value, b"tx_val");
        assert_eq!(store.get("k2").unwrap().unwrap().value, b"new_val");
        assert_eq!(store.len(), 2);

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("k1").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("k1").unwrap().unwrap().meta.version, 1);
        assert_eq!(store.get("k2").unwrap(), None);
        assert_eq!(store.len(), 1);

        store.begin();
        store
            .set("k1", b"committed".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("k2", b"added".to_vec(), SetOptions::default())
            .unwrap();
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("k1").unwrap().unwrap().value, b"committed");
        assert_eq!(store.get("k1").unwrap().unwrap().meta.version, 2);
        assert_eq!(store.get("k2").unwrap().unwrap().value, b"added");
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn delete_shadowing_and_reinsert_in_transaction() {
        let mut store = make_store(1_000);
        store
            .set("k", b"base".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        assert_eq!(store.delete("k").unwrap(), true);
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());

        let reinserted = store
            .set(
                "k",
                b"fresh".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(reinserted.version, 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"fresh");

        store.delete("k").unwrap();
        store.commit().unwrap();

        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn depth_two_inner_commit_outer_rollback_and_inner_rollback_outer_commit() {
        let mut store = make_store(1_000);
        store
            .set("a", b"base".to_vec(), SetOptions::default())
            .unwrap();

        // Inner commit + outer rollback => base untouched.
        store.begin();
        store
            .set("outer", b"1".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        assert_eq!(store.tx_depth(), 2);
        store
            .set("inner", b"2".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("a").unwrap();
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("a").unwrap(), None);
        assert_eq!(store.get("inner").unwrap().unwrap().value, b"2");

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("outer").unwrap(), None);
        assert_eq!(store.get("inner").unwrap(), None);

        // Inner rollback + outer commit => only outer changes survive.
        store.begin();
        store
            .set("outer", b"kept".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("outer", b"discarded".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("inner", b"discarded".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("a").unwrap();
        store.rollback().unwrap();

        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("outer").unwrap().unwrap().value, b"kept");
        assert_eq!(store.get("inner").unwrap(), None);

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("outer").unwrap().unwrap().value, b"kept");
        assert_eq!(store.get("inner").unwrap(), None);
    }

    #[test]
    fn depth_three_nested_transactions_full_commit_and_partial_rollback() {
        let mut store = make_store(1_000);
        store
            .set("k", b"v0".to_vec(), SetOptions::default())
            .unwrap();

        store.begin(); // depth 1
        store
            .set("k", b"v1".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("d1", b"1".to_vec(), SetOptions::default())
            .unwrap();

        store.begin(); // depth 2
        store
            .set("k", b"v2".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("d2", b"2".to_vec(), SetOptions::default())
            .unwrap();

        store.begin(); // depth 3
        assert_eq!(store.tx_depth(), 3);
        let meta3 = store
            .set("k", b"v3".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(meta3.version, 4);
        store
            .set("d3", b"3".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("d1").unwrap();
        assert_eq!(store.get("d1").unwrap(), None);
        assert_eq!(store.len(), 3); // k, d2, d3

        // Commit depth 3 into depth 2.
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 2);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v3");
        assert_eq!(store.get("d1").unwrap(), None);

        // Open another depth 3 and roll it back.
        store.begin();
        store
            .set("d3_aborted", b"x".to_vec(), SetOptions::default())
            .unwrap();
        store.rollback().unwrap();
        assert_eq!(store.get("d3_aborted").unwrap(), None);

        // Commit depth 2 into depth 1, then commit depth 1 into base.
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 1);
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);

        assert_eq!(store.get("k").unwrap().unwrap().value, b"v3");
        assert_eq!(store.get("k").unwrap().unwrap().meta.version, 4);
        assert_eq!(store.get("d1").unwrap(), None);
        assert_eq!(store.get("d2").unwrap().unwrap().value, b"2");
        assert_eq!(store.get("d3").unwrap().unwrap().value, b"3");
        assert_eq!(store.len(), 3);
    }
}

mod clock_and_errors {
    use super::*;

    #[test]
    fn system_clock_returns_nonzero_unix_timestamp() {
        let clock = SystemClock;
        let now = clock.now_ms();
        assert!(now > 1_577_836_800_000); // > 2020-01-01T00:00:00Z

        let mut store = KvStore::new(SystemClock);
        store
            .set("sys", b"ok".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(store.get("sys").unwrap().unwrap().value, b"ok");
    }

    #[test]
    fn store_error_display_and_error_trait() {
        let cases: Vec<(StoreError, &str)> = vec![
            (StoreError::EmptyKey, "empty"),
            (StoreError::NoActiveTransaction, "transaction"),
            (
                StoreError::VersionMismatch {
                    key: "k1".into(),
                    expected: 3,
                    actual: Some(2),
                },
                "k1",
            ),
            (
                StoreError::VersionMismatch {
                    key: "k2".into(),
                    expected: 1,
                    actual: None,
                },
                "k2",
            ),
            (
                StoreError::KeyAlreadyExists { key: "dup".into() },
                "dup",
            ),
            (
                StoreError::KeyNotFound {
                    key: "missing".into(),
                },
                "missing",
            ),
        ];

        for (err, expected_substr) in cases {
            let msg = err.to_string();
            assert!(!msg.is_empty());
            assert!(
                msg.contains(expected_substr),
                "expected '{}' to contain '{}'",
                msg,
                expected_substr
            );
            let dyn_err: &dyn Error = &err;
            assert_eq!(dyn_err.to_string(), msg);
        }
    }
}
