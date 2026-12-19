use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

fn store_at(initial_ms: u64) -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(initial_ms))
}

mod crud_and_validation {
    use super::*;

    #[test]
    fn basic_set_get_overwrite_delete_and_counts() {
        let mut store = store_at(1_000);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("missing").unwrap(), None);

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
        assert!(!store.is_empty());
        assert_eq!(store.len(), 1);
        assert_eq!(
            store.get("alpha").unwrap(),
            Some(Entry {
                key: "alpha".to_string(),
                value: b"first".to_vec(),
                meta: meta1,
            })
        );

        let meta2 = store
            .set("alpha", b"second".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(meta2.version, 2);
        assert_eq!(store.len(), 1);
        assert_eq!(store.get("alpha").unwrap().unwrap().value, b"second");

        // Binary values including empty byte slices are supported.
        let meta_bin = store
            .set("bin", vec![0, 255, 1, 2], SetOptions::default())
            .unwrap();
        assert_eq!(meta_bin.version, 1);
        let meta_empty = store
            .set("empty_val", Vec::new(), SetOptions::default())
            .unwrap();
        assert_eq!(meta_empty.version, 1);
        assert_eq!(store.len(), 3);
        assert_eq!(store.get("empty_val").unwrap().unwrap().value, Vec::<u8>::new());

        assert!(store.delete("alpha").unwrap());
        assert!(!store.delete("alpha").unwrap());
        assert_eq!(store.get("alpha").unwrap(), None);
        assert_eq!(store.len(), 2);

        // Re-inserting after delete resets version to 1.
        let meta3 = store
            .set("alpha", b"reborn".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(meta3.version, 1);
    }

    #[test]
    fn empty_key_rejected_across_operations() {
        let mut store = store_at(0);

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set("", b"v".to_vec(), SetOptions::default()),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(
            store.set(
                "",
                b"v".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    only_if_present: true,
                    expected_version: Some(1),
                    ttl_ms: Some(100),
                },
            ),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    }
}

mod ttl_and_expiration {
    use super::*;

    #[test]
    fn ttl_lifecycle_boundaries_and_version_reset() {
        let mut store = store_at(100);

        let meta = store
            .set(
                "session",
                b"tok".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, Some(150));

        // Before expiry: live.
        store.clock().advance(49);
        assert_eq!(store.clock().now_ms(), 149);
        assert!(store.get("session").unwrap().is_some());
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        // Exact expiry boundary (now_ms == expires_at_ms): expired.
        store.clock().advance(1);
        assert_eq!(store.clock().now_ms(), 150);
        assert_eq!(store.get("session").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(!store.delete("session").unwrap());

        // Re-creating an expired key resets version to 1.
        let recreated = store
            .set("session", b"tok2".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(recreated.expires_at_ms, None);
    }

    #[test]
    fn zero_ttl_expires_immediately_and_saturating_clock_math() {
        let mut store = store_at(500);

        let meta = store
            .set(
                "ephemeral",
                b"gone".to_vec(),
                SetOptions {
                    ttl_ms: Some(0),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, Some(500));
        assert_eq!(store.get("ephemeral").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);

        // Saturating TTL and clock advance near u64::MAX.
        store.clock().set(u64::MAX - 10);
        let far = store
            .set(
                "far",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(far.expires_at_ms, Some(u64::MAX));
        assert!(store.get("far").unwrap().is_some());

        store.clock().advance(1_000);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert_eq!(store.get("far").unwrap(), None);
    }

    #[test]
    fn purge_expired_base_and_transaction_layers() {
        let mut store = store_at(0);
        store
            .set(
                "a",
                b"1".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "b",
                b"2".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set("c", b"3".to_vec(), SetOptions::default())
            .unwrap();

        store.clock().advance(10);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 2);

        // Inside a transaction, purge_expired operates on the innermost layer only.
        store.begin();
        store
            .set(
                "tx_short",
                b"x".to_vec(),
                SetOptions {
                    ttl_ms: Some(5),
                    ..Default::default()
                },
            )
            .unwrap();
        // Overwrite live base key "c" with a short TTL in the transaction.
        store
            .set(
                "c",
                b"3_short".to_vec(),
                SetOptions {
                    ttl_ms: Some(5),
                    ..Default::default()
                },
            )
            .unwrap();

        store.clock().advance(5);
        // Inner layer has 2 expired entries: "tx_short" and "c".
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        // "c" must remain invisible (shadowed), not resurrected from base.
        assert_eq!(store.get("c").unwrap(), None);
        assert_eq!(store.get("tx_short").unwrap(), None);
        assert!(store.get("b").unwrap().is_some());

        // Rolling back restores base key "c".
        store.rollback().unwrap();
        assert_eq!(store.get("c").unwrap().unwrap().value, b"3");
    }
}

mod conditional_operations {
    use super::*;

    #[test]
    fn conditional_set_options_on_absent_live_and_expired_keys() {
        let mut store = store_at(0);

        // Absent key checks.
        assert_eq!(
            store.set(
                "k",
                b"v".to_vec(),
                SetOptions {
                    only_if_present: true,
                    ..Default::default()
                },
            ),
            Err(StoreError::KeyNotFound {
                key: "k".to_string(),
            })
        );
        assert_eq!(
            store.set(
                "k",
                b"v".to_vec(),
                SetOptions {
                    expected_version: Some(1),
                    ..Default::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None,
            })
        );
        // Combined only_if_absent + only_if_present on absent key -> KeyNotFound (step 3).
        assert_eq!(
            store.set(
                "k",
                b"v".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    only_if_present: true,
                    ..Default::default()
                },
            ),
            Err(StoreError::KeyNotFound {
                key: "k".to_string(),
            })
        );

        // Create with only_if_absent succeeds.
        let m1 = store
            .set(
                "k",
                b"v1".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    ttl_ms: Some(100),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(m1.version, 1);

        // Live key checks.
        assert_eq!(
            store.set(
                "k",
                b"v2".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    ..Default::default()
                },
            ),
            Err(StoreError::KeyAlreadyExists {
                key: "k".to_string(),
            })
        );
        // Combined only_if_absent + only_if_present on live key -> KeyAlreadyExists (step 2).
        assert_eq!(
            store.set(
                "k",
                b"v2".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    only_if_present: true,
                    ..Default::default()
                },
            ),
            Err(StoreError::KeyAlreadyExists {
                key: "k".to_string(),
            })
        );
        // Wrong expected_version does not mutate store.
        assert_eq!(
            store.set(
                "k",
                b"v2".to_vec(),
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(99),
                    ..Default::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 99,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");
        assert_eq!(store.get("k").unwrap().unwrap().meta.version, 1);

        // Matching only_if_present + expected_version succeeds.
        let m2 = store
            .set(
                "k",
                b"v2".to_vec(),
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(1),
                    ttl_ms: Some(50),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(m2.version, 2);

        // After expiration, key is treated identically to absent.
        store.clock().advance(50);
        assert_eq!(
            store.set(
                "k",
                b"v3".to_vec(),
                SetOptions {
                    only_if_present: true,
                    ..Default::default()
                },
            ),
            Err(StoreError::KeyNotFound {
                key: "k".to_string(),
            })
        );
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
                key: "k".to_string(),
                expected: 2,
                actual: None,
            })
        );
        let m3 = store
            .set(
                "k",
                b"v3".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(m3.version, 1);
    }

    #[test]
    fn delete_if_version_cases() {
        let mut store = store_at(0);

        // Absent key.
        assert_eq!(
            store.delete_if_version("k", 1),
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None,
            })
        );

        // Live key: mismatch then match.
        store
            .set("k", b"v1".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("k", b"v2".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(
            store.delete_if_version("k", 1),
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert!(store.get("k").unwrap().is_some());

        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert_eq!(store.get("k").unwrap(), None);

        // Expired key.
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
                key: "exp".to_string(),
                expected: 1,
                actual: None,
            })
        );
    }
}

mod prefix_scan {
    use super::*;

    #[test]
    fn scan_prefix_ordering_limits_expiry_and_transactions() {
        let mut store = store_at(0);

        for (k, v, ttl) in [
            ("user:3", "c", None),
            ("user:1", "a", None),
            ("user:2", "b", Some(10)),
            ("item:1", "x", None),
            ("item:2", "y", None),
        ] {
            store
                .set(
                    k,
                    v.as_bytes().to_vec(),
                    SetOptions {
                        ttl_ms: ttl,
                        ..Default::default()
                    },
                )
                .unwrap();
        }

        // Empty prefix scans all live keys in lexicographical order.
        let all_keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(
            all_keys,
            vec!["item:1", "item:2", "user:1", "user:2", "user:3"]
        );

        // Limits: Some(0) and Some(n).
        assert!(store.scan_prefix("user:", Some(0)).is_empty());
        let limited: Vec<String> = store
            .scan_prefix("user:", Some(2))
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(limited, vec!["user:1", "user:2"]);

        // Expire user:2.
        store.clock().advance(10);
        let after_exp: Vec<String> = store
            .scan_prefix("user:", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(after_exp, vec!["user:1", "user:3"]);

        // Transactional updates, inserts, and deletes reflected without duplicates.
        store.begin();
        store.delete("user:1").unwrap();
        store
            .set("user:3", b"c_updated".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("user:0", b"zero".to_vec(), SetOptions::default())
            .unwrap();

        let tx_scan = store.scan_prefix("user:", None);
        let tx_pairs: Vec<(String, Vec<u8>)> =
            tx_scan.into_iter().map(|e| (e.key, e.value)).collect();
        assert_eq!(
            tx_pairs,
            vec![
                ("user:0".to_string(), b"zero".to_vec()),
                ("user:3".to_string(), b"c_updated".to_vec()),
            ]
        );

        // Limit applied after merging and filtering.
        let tx_limited: Vec<String> = store
            .scan_prefix("user:", Some(1))
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(tx_limited, vec!["user:0"]);

        store.rollback().unwrap();
        let after_rb: Vec<String> = store
            .scan_prefix("user:", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(after_rb, vec!["user:1", "user:3"]);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn no_active_transaction_errors() {
        let mut store = store_at(0);
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn single_level_commit_and_rollback() {
        let mut store = store_at(0);
        store
            .set("a", b"base_a".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("b", b"base_b".to_vec(), SetOptions::default())
            .unwrap();

        // Rollback discards writes and shadowing deletes.
        store.begin();
        assert_eq!(store.tx_depth(), 1);
        store
            .set("a", b"tx_a".to_vec(), SetOptions::default())
            .unwrap();
        assert!(store.delete("b").unwrap());
        store
            .set("c", b"tx_c".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(store.len(), 2);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"tx_a");
        assert_eq!(store.get("a").unwrap().unwrap().meta.version, 2);
        assert_eq!(store.get("b").unwrap(), None);
        assert_eq!(store.get("c").unwrap().unwrap().value, b"tx_c");

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.len(), 2);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"base_a");
        assert_eq!(store.get("a").unwrap().unwrap().meta.version, 1);
        assert_eq!(store.get("b").unwrap().unwrap().value, b"base_b");
        assert_eq!(store.get("c").unwrap(), None);

        // Commit applies writes and deletes to base store.
        store.begin();
        store
            .set("a", b"committed_a".to_vec(), SetOptions::default())
            .unwrap();
        assert!(store.delete("b").unwrap());
        store
            .set("c", b"committed_c".to_vec(), SetOptions::default())
            .unwrap();
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.len(), 2);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"committed_a");
        assert_eq!(store.get("a").unwrap().unwrap().meta.version, 2);
        assert_eq!(store.get("b").unwrap(), None);
        assert_eq!(store.get("c").unwrap().unwrap().value, b"committed_c");
    }

    #[test]
    fn nested_transactions_depth_two_and_three() {
        let mut store = store_at(0);
        store
            .set("k", b"base".to_vec(), SetOptions::default())
            .unwrap();

        // Depth 2: inner commit + outer rollback leaves base untouched.
        store.begin();
        assert_eq!(store.tx_depth(), 1);
        store
            .set("outer", b"1".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        assert_eq!(store.tx_depth(), 2);
        store
            .set("k", b"inner".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("inner", b"2".to_vec(), SetOptions::default())
            .unwrap();
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"inner");
        assert_eq!(store.get("inner").unwrap().unwrap().value, b"2");

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("outer").unwrap(), None);
        assert_eq!(store.get("inner").unwrap(), None);

        // Depth 2: inner rollback + outer commit preserves only outer changes.
        store.begin();
        store
            .set("outer", b"keep".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        assert!(store.delete("k").unwrap());
        assert!(store.delete("outer").unwrap());
        assert_eq!(store.len(), 0);
        store.rollback().unwrap();
        assert_eq!(store.len(), 2);
        store.commit().unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("outer").unwrap().unwrap().value, b"keep");

        // Depth 3: full commit with delete and re-insert across levels.
        store.begin(); // depth 1
        assert!(store.delete("k").unwrap());
        assert_eq!(store.get("k").unwrap(), None);

        store.begin(); // depth 2
        let m_reinsert = store
            .set("k", b"d2".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(m_reinsert.version, 1);

        store.begin(); // depth 3
        assert_eq!(store.tx_depth(), 3);
        let m_d3 = store
            .set(
                "k",
                b"d3".to_vec(),
                SetOptions {
                    expected_version: Some(1),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(m_d3.version, 2);
        assert_eq!(store.delete_if_version("outer", 1), Ok(true));

        store.commit().unwrap(); // 3 -> 2
        assert_eq!(store.tx_depth(), 2);
        store.commit().unwrap(); // 2 -> 1
        assert_eq!(store.tx_depth(), 1);
        store.commit().unwrap(); // 1 -> base
        assert_eq!(store.tx_depth(), 0);

        let final_k = store.get("k").unwrap().unwrap();
        assert_eq!(final_k.value, b"d3");
        assert_eq!(final_k.meta.version, 2);
        assert_eq!(store.get("outer").unwrap(), None);
        assert_eq!(store.len(), 1);
    }
}

mod clock_and_error {
    use super::*;
    use std::error::Error;
    use std::sync::Arc;
    use std::thread;

    #[test]
    fn system_clock_and_manual_clock_sanity() {
        let sys = SystemClock::default();
        let sys_copy = sys;
        let t1 = sys.now_ms();
        let t2 = sys_copy.now_ms();
        assert!(t1 > 0);
        assert!(t2 >= t1);

        let store = KvStore::new(SystemClock);
        assert!(store.clock().now_ms() > 0);

        // Verify ManualClock is Send + Sync and thread-safe.
        let clock = Arc::new(ManualClock::new(10));
        let c1 = Arc::clone(&clock);
        let handle = thread::spawn(move || {
            c1.advance(25);
        });
        handle.join().unwrap();
        assert_eq!(clock.now_ms(), 35);
    }

    #[test]
    fn store_error_display_and_error_trait() {
        let cases: Vec<(StoreError, &[&str])> = vec![
            (StoreError::EmptyKey, &["empty"]),
            (StoreError::NoActiveTransaction, &["transaction"]),
            (
                StoreError::VersionMismatch {
                    key: "foo".to_string(),
                    expected: 2,
                    actual: Some(5),
                },
                &["foo", "2", "5"],
            ),
            (
                StoreError::VersionMismatch {
                    key: "bar".to_string(),
                    expected: 1,
                    actual: None,
                },
                &["bar", "1", "none"],
            ),
            (
                StoreError::KeyAlreadyExists {
                    key: "dup".to_string(),
                },
                &["dup", "exists"],
            ),
            (
                StoreError::KeyNotFound {
                    key: "miss".to_string(),
                },
                &["miss", "not found"],
            ),
        ];

        for (err, expected_substrings) in cases {
            let msg = err.to_string();
            assert!(!msg.is_empty());
            for sub in expected_substrings {
                assert!(
                    msg.contains(sub),
                    "expected '{msg}' to contain '{sub}'"
                );
            }
            let _: &dyn Error = &err;
        }
    }
}
