use p2_kv_store::{Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock};

fn new_manual_store(initial_ms: u64) -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(initial_ms))
}

mod basic_operations {
    use super::*;

    #[test]
    fn set_get_overwrite_and_delete() {
        let mut store = new_manual_store(1_000);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("alpha").unwrap(), None);

        let meta_v1 = store
            .set("alpha", b"first".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(
            meta_v1,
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
                key: "alpha".to_owned(),
                value: b"first".to_vec(),
                meta: meta_v1,
            })
        );

        let meta_v2 = store
            .set("alpha", b"second".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(meta_v2.version, 2);
        assert_eq!(store.len(), 1);
        assert_eq!(store.get("alpha").unwrap().unwrap().value, b"second");

        assert!(store.delete("alpha").unwrap());
        assert!(!store.delete("alpha").unwrap());
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("alpha").unwrap(), None);

        // Re-creating a deleted key resets version to 1.
        let meta_recreated = store
            .set("alpha", b"third".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(meta_recreated.version, 1);
    }

    #[test]
    fn supports_empty_and_binary_byte_values() {
        let mut store = new_manual_store(0);
        store.set("empty", Vec::new(), SetOptions::default()).unwrap();
        store
            .set("binary", vec![0, 1, 255, 128, 0], SetOptions::default())
            .unwrap();

        assert_eq!(store.get("empty").unwrap().unwrap().value, Vec::<u8>::new());
        assert_eq!(
            store.get("binary").unwrap().unwrap().value,
            vec![0, 1, 255, 128, 0]
        );
    }

    #[test]
    fn rejects_empty_key_on_point_operations() {
        let mut store = new_manual_store(0);

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set("", b"val".to_vec(), SetOptions::default()),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    }
}

mod ttl_and_expiration {
    use super::*;

    #[test]
    fn expires_at_exact_boundary_and_resets_version_on_recreate() {
        let mut store = new_manual_store(1_000);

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
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, Some(1_500));

        // Just before expiration: still live.
        store.clock().advance(499);
        assert!(store.get("session").unwrap().is_some());
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        // Exact boundary (now_ms == expires_at_ms): expired.
        store.clock().advance(1);
        assert_eq!(store.clock().now_ms(), 1_500);
        assert_eq!(store.get("session").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(!store.delete("session").unwrap());

        // Re-creating an expired key assigns version 1.
        let recreated = store
            .set("session", b"new-token".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(recreated.expires_at_ms, None);
    }

    #[test]
    fn ttl_zero_expires_immediately() {
        let mut store = new_manual_store(500);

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
        assert!(store.is_empty());
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn ttl_and_manual_clock_saturate_on_overflow() {
        let mut store = new_manual_store(u64::MAX - 10);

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

        store.clock().set(42);
        assert_eq!(store.clock().now_ms(), 42);
    }

    #[test]
    fn purge_expired_base_and_transaction_layers() {
        let mut store = new_manual_store(100);
        store
            .set(
                "a",
                b"1".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "b",
                b"2".to_vec(),
                SetOptions {
                    ttl_ms: Some(200),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set("keep", b"3".to_vec(), SetOptions::default())
            .unwrap();

        store.clock().advance(60);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 2);

        // Inside a transaction, purge_expired operates only on the innermost layer
        // and must not resurrect shadowed live outer entries.
        store.begin();
        store
            .set(
                "tx_only",
                b"4".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "keep",
                b"shadow".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();

        // Advance past tx entries (170) and also past base "b" (300).
        store.clock().set(350);
        assert_eq!(store.get("keep").unwrap(), None);
        assert_eq!(store.get("tx_only").unwrap(), None);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        // "keep" must still be invisible inside the transaction.
        assert_eq!(store.get("keep").unwrap(), None);

        // Rolling back leaves base "b" still present (expired) until base purge.
        store.rollback().unwrap();
        assert_eq!(store.get("keep").unwrap().unwrap().value, b"3");
        assert_eq!(store.purge_expired(), 1);
    }
}

mod conditional_writes_and_deletes {
    use super::*;

    #[test]
    fn only_if_absent_and_only_if_present() {
        let mut store = new_manual_store(0);

        let present_err = store.set(
            "k",
            b"v1".to_vec(),
            SetOptions {
                only_if_present: true,
                ..Default::default()
            },
        );
        assert_eq!(
            present_err,
            Err(StoreError::KeyNotFound {
                key: "k".to_owned(),
            })
        );
        assert!(store.is_empty());

        let meta = store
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
        assert_eq!(meta.version, 1);

        let absent_err = store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                only_if_absent: true,
                ..Default::default()
            },
        );
        assert_eq!(
            absent_err,
            Err(StoreError::KeyAlreadyExists {
                key: "k".to_owned(),
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");

        // Both flags set on an existing key fails with KeyAlreadyExists first.
        let both_existing = store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..Default::default()
            },
        );
        assert_eq!(
            both_existing,
            Err(StoreError::KeyAlreadyExists {
                key: "k".to_owned(),
            })
        );

        // Once expired, key counts as absent.
        store.clock().advance(100);
        let both_expired = store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..Default::default()
            },
        );
        assert_eq!(
            both_expired,
            Err(StoreError::KeyNotFound {
                key: "k".to_owned(),
            })
        );

        let recreated = store
            .set(
                "k",
                b"v2".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn expected_version_checks_on_absent_live_and_expired_keys() {
        let mut store = new_manual_store(0);

        let absent_err = store.set(
            "k",
            b"v1".to_vec(),
            SetOptions {
                expected_version: Some(1),
                ..Default::default()
            },
        );
        assert_eq!(
            absent_err,
            Err(StoreError::VersionMismatch {
                key: "k".to_owned(),
                expected: 1,
                actual: None,
            })
        );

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

        let mismatch_err = store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                expected_version: Some(2),
                ..Default::default()
            },
        );
        assert_eq!(
            mismatch_err,
            Err(StoreError::VersionMismatch {
                key: "k".to_owned(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");

        let updated = store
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
        assert_eq!(updated.version, 2);

        // After expiry, expected_version reports actual: None.
        store.clock().advance(50);
        let expired_err = store.set(
            "k",
            b"v3".to_vec(),
            SetOptions {
                expected_version: Some(2),
                ..Default::default()
            },
        );
        assert_eq!(
            expired_err,
            Err(StoreError::VersionMismatch {
                key: "k".to_owned(),
                expected: 2,
                actual: None,
            })
        );
    }

    #[test]
    fn delete_if_version_handles_match_mismatch_absent_and_expired() {
        let mut store = new_manual_store(0);

        assert_eq!(
            store.delete_if_version("missing", 1),
            Err(StoreError::VersionMismatch {
                key: "missing".to_owned(),
                expected: 1,
                actual: None,
            })
        );

        store
            .set("item", b"v1".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("item", b"v2".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(
            store.delete_if_version("item", 1),
            Err(StoreError::VersionMismatch {
                key: "item".to_owned(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert!(store.get("item").unwrap().is_some());

        assert!(store.delete_if_version("item", 2).unwrap());
        assert_eq!(store.get("item").unwrap(), None);

        store
            .set(
                "temp",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store.clock().advance(10);
        assert_eq!(
            store.delete_if_version("temp", 1),
            Err(StoreError::VersionMismatch {
                key: "temp".to_owned(),
                expected: 1,
                actual: None,
            })
        );
    }
}

mod prefix_scan {
    use super::*;

    #[test]
    fn scans_ordered_entries_with_prefix_limit_and_expiry() {
        let mut store = new_manual_store(0);
        store.set("user:3", b"c".to_vec(), SetOptions::default()).unwrap();
        store.set("user:1", b"a".to_vec(), SetOptions::default()).unwrap();
        store
            .set(
                "user:2",
                b"b".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store.set("order:1", b"o".to_vec(), SetOptions::default()).unwrap();

        store.clock().advance(10);

        let all_keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(all_keys, vec!["order:1", "user:1", "user:3"]);

        let user_keys: Vec<String> = store
            .scan_prefix("user:", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(user_keys, vec!["user:1", "user:3"]);

        let limited: Vec<String> = store
            .scan_prefix("user:", Some(1))
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(limited, vec!["user:1"]);

        assert!(store.scan_prefix("", Some(0)).is_empty());
        assert!(store.scan_prefix("missing:", None).is_empty());
    }

    #[test]
    fn reflects_transactional_inserts_updates_and_deletes_without_duplicates() {
        let mut store = new_manual_store(0);
        store.set("p:1", b"base1".to_vec(), SetOptions::default()).unwrap();
        store.set("p:2", b"base2".to_vec(), SetOptions::default()).unwrap();
        store.set("p:4", b"base4".to_vec(), SetOptions::default()).unwrap();

        store.begin();
        store.set("p:2", b"tx1_2".to_vec(), SetOptions::default()).unwrap();
        store.set("p:3", b"tx1_3".to_vec(), SetOptions::default()).unwrap();
        store.delete("p:4").unwrap();

        store.begin();
        store.set("p:2", b"tx2_2".to_vec(), SetOptions::default()).unwrap();
        store.delete("p:1").unwrap();
        store.set("p:5", b"tx2_5".to_vec(), SetOptions::default()).unwrap();

        let entries = store.scan_prefix("p:", None);
        let pairs: Vec<(String, Vec<u8>)> = entries.into_iter().map(|e| (e.key, e.value)).collect();
        assert_eq!(
            pairs,
            vec![
                ("p:2".to_owned(), b"tx2_2".to_vec()),
                ("p:3".to_owned(), b"tx1_3".to_vec()),
                ("p:5".to_owned(), b"tx2_5".to_vec()),
            ]
        );
        assert_eq!(store.len(), 3);

        let limited = store.scan_prefix("p:", Some(2));
        assert_eq!(limited.len(), 2);
        assert_eq!(limited[0].key, "p:2");
        assert_eq!(limited[1].key, "p:3");
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_without_active_transaction_fail() {
        let mut store = new_manual_store(0);
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn single_transaction_read_your_writes_commit_and_rollback() {
        let mut store = new_manual_store(0);
        store.set("a", b"1".to_vec(), SetOptions::default()).unwrap();

        store.begin();
        assert_eq!(store.tx_depth(), 1);
        store.set("a", b"2".to_vec(), SetOptions::default()).unwrap();
        store.set("b", b"3".to_vec(), SetOptions::default()).unwrap();
        assert_eq!(store.get("a").unwrap().unwrap().value, b"2");
        assert_eq!(store.get("a").unwrap().unwrap().meta.version, 2);
        assert_eq!(store.len(), 2);

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"1");
        assert_eq!(store.get("a").unwrap().unwrap().meta.version, 1);
        assert_eq!(store.get("b").unwrap(), None);
        assert_eq!(store.len(), 1);

        store.begin();
        store.delete("a").unwrap();
        store.set("c", b"4".to_vec(), SetOptions::default()).unwrap();
        assert_eq!(store.get("a").unwrap(), None);
        assert_eq!(store.len(), 1);

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("a").unwrap(), None);
        assert_eq!(store.get("c").unwrap().unwrap().value, b"4");
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn nested_inner_commit_then_outer_rollback() {
        let mut store = new_manual_store(0);
        store.set("k", b"base".to_vec(), SetOptions::default()).unwrap();

        store.begin();
        store.set("outer", b"1".to_vec(), SetOptions::default()).unwrap();

        store.begin();
        assert_eq!(store.tx_depth(), 2);
        store.set("k", b"inner".to_vec(), SetOptions::default()).unwrap();
        store.set("inner", b"2".to_vec(), SetOptions::default()).unwrap();
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"inner");
        assert_eq!(store.get("inner").unwrap().unwrap().value, b"2");
        assert_eq!(store.len(), 3);

        // Rolling back outer transaction must discard inner committed changes too.
        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("outer").unwrap(), None);
        assert_eq!(store.get("inner").unwrap(), None);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn nested_inner_rollback_then_outer_commit() {
        let mut store = new_manual_store(0);
        store.set("k", b"base".to_vec(), SetOptions::default()).unwrap();

        store.begin();
        store.set("k", b"outer".to_vec(), SetOptions::default()).unwrap();

        store.begin();
        store.delete("k").unwrap();
        store.set("temp", b"discard".to_vec(), SetOptions::default()).unwrap();
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 1);
        store.rollback().unwrap();

        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"outer");
        assert_eq!(store.get("temp").unwrap(), None);

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"outer");
        assert_eq!(store.get("k").unwrap().unwrap().meta.version, 2);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn depth_three_full_commit_with_shadowing_deletes() {
        let mut store = new_manual_store(0);
        store.set("a", b"base_a".to_vec(), SetOptions::default()).unwrap();
        store.set("b", b"base_b".to_vec(), SetOptions::default()).unwrap();

        store.begin(); // depth 1
        store.set("c", b"tx1_c".to_vec(), SetOptions::default()).unwrap();

        store.begin(); // depth 2
        store.delete("a").unwrap();
        store.set("b", b"tx2_b".to_vec(), SetOptions::default()).unwrap();

        store.begin(); // depth 3
        assert_eq!(store.tx_depth(), 3);
        store.delete("b").unwrap();
        store.set("d", b"tx3_d".to_vec(), SetOptions::default()).unwrap();
        // Re-creating "a" deleted in depth 2 should start at version 1.
        let a_meta = store
            .set("a", b"tx3_a".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(a_meta.version, 1);

        assert_eq!(store.get("a").unwrap().unwrap().value, b"tx3_a");
        assert_eq!(store.get("b").unwrap(), None);
        assert_eq!(store.get("c").unwrap().unwrap().value, b"tx1_c");
        assert_eq!(store.get("d").unwrap().unwrap().value, b"tx3_d");
        assert_eq!(store.len(), 3);

        store.commit().unwrap(); // depth 3 -> 2
        store.commit().unwrap(); // depth 2 -> 1
        store.commit().unwrap(); // depth 1 -> base

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"tx3_a");
        assert_eq!(store.get("a").unwrap().unwrap().meta.version, 1);
        assert_eq!(store.get("b").unwrap(), None);
        assert_eq!(store.get("c").unwrap().unwrap().value, b"tx1_c");
        assert_eq!(store.get("d").unwrap().unwrap().value, b"tx3_d");
        assert_eq!(store.len(), 3);
    }
}

mod clock_and_errors {
    use super::*;

    #[test]
    fn system_clock_returns_nonzero_epoch_ms_and_is_monotonic_enough_for_store() {
        let clock = SystemClock;
        let now = clock.now_ms();
        assert!(now > 0);

        let mut store = KvStore::new(SystemClock);
        store
            .set("sys", b"ok".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(store.get("sys").unwrap().unwrap().value, b"ok");
    }

    #[test]
    fn store_error_display_messages_are_non_empty_and_descriptive() {
        let cases = [
            StoreError::EmptyKey,
            StoreError::NoActiveTransaction,
            StoreError::VersionMismatch {
                key: "k1".to_owned(),
                expected: 2,
                actual: Some(1),
            },
            StoreError::VersionMismatch {
                key: "k2".to_owned(),
                expected: 1,
                actual: None,
            },
            StoreError::KeyAlreadyExists {
                key: "k3".to_owned(),
            },
            StoreError::KeyNotFound {
                key: "k4".to_owned(),
            },
        ];

        for err in cases {
            let text = err.to_string();
            assert!(!text.is_empty());
            let std_err: &dyn std::error::Error = &err;
            assert_eq!(std_err.to_string(), text);
        }

        assert!(StoreError::VersionMismatch {
            key: "k1".to_owned(),
            expected: 2,
            actual: Some(1),
        }
        .to_string()
        .contains("k1"));
    }
}
