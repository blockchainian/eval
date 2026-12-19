use p2_kv_store::{Clock, Entry, KvError, KvStore, ManualClock, SystemClock, WriteOptions};

fn store_at(initial_ms: u64) -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(initial_ms))
}

mod basic_operations {
    use super::*;

    #[test]
    fn empty_store_state_and_absent_read() {
        let store = store_at(1_000);

        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("missing"), Ok(None));
    }

    #[test]
    fn put_get_overwrite_and_version_increment() {
        let mut store = store_at(1_000);

        let first = store.put("alpha", b"hello".to_vec()).unwrap();
        assert_eq!(first.version, 1);
        assert_eq!(first.expires_at_ms, None);

        let entry = store.get("alpha").unwrap().unwrap();
        assert_eq!(
            entry,
            Entry {
                key: "alpha".to_owned(),
                value: b"hello".to_vec(),
                version: 1,
                expires_at_ms: None,
            }
        );
        assert!(!store.is_empty());
        assert_eq!(store.len(), 1);

        let second = store.put("alpha", vec![0, 255, 1, 128]).unwrap();
        assert_eq!(second.version, 2);
        assert_eq!(second.expires_at_ms, None);

        let updated = store.get("alpha").unwrap().unwrap();
        assert_eq!(updated.value, vec![0, 255, 1, 128]);
        assert_eq!(updated.version, 2);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn supports_arbitrary_bytes_and_utf8_keys() {
        let mut store = store_at(0);
        let binary_val: Vec<u8> = (0u8..=255u8).collect();

        store.put("key/🚀/日本語", binary_val.clone()).unwrap();
        let entry = store.get("key/🚀/日本語").unwrap().unwrap();
        assert_eq!(entry.value, binary_val);
        assert_eq!(entry.version, 1);
    }

    #[test]
    fn delete_and_recreate_resets_version_to_one() {
        let mut store = store_at(1_000);

        store.put("k", b"v1".to_vec()).unwrap();
        store.put("k", b"v2".to_vec()).unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().version, 2);

        assert_eq!(store.delete("k"), Ok(true));
        assert_eq!(store.delete("k"), Ok(false));
        assert_eq!(store.get("k"), Ok(None));
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);

        let recreated = store.put("k", b"v3".to_vec()).unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn query_operations_and_clock_control_use_shared_reference() {
        let mut store = store_at(100);
        store
            .put_with_options("k", b"v".to_vec(), WriteOptions::new().with_ttl_ms(50))
            .unwrap();

        let shared: &KvStore<ManualClock> = &store;
        assert_eq!(shared.now_ms(), 100);
        assert_eq!(shared.len(), 1);
        assert!(!shared.is_empty());
        assert_eq!(shared.transaction_depth(), 0);
        assert_eq!(shared.scan_prefix("", None).len(), 1);
        assert!(shared.get("k").unwrap().is_some());

        assert_eq!(shared.clock().advance_ms(50), 150);
        assert_eq!(shared.now_ms(), 150);
        assert_eq!(shared.get("k"), Ok(None));
        assert_eq!(shared.len(), 0);
        assert!(shared.is_empty());
        assert!(shared.scan_prefix("", None).is_empty());

        shared.clock().set_ms(120);
        assert_eq!(shared.now_ms(), 120);
        assert!(shared.get("k").unwrap().is_some());
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn rejects_empty_key_on_point_operations() {
        let mut store = store_at(1_000);

        assert_eq!(store.get(""), Err(KvError::EmptyKey));
        assert_eq!(store.put("", b"v".to_vec()), Err(KvError::EmptyKey));
        assert_eq!(
            store.put_with_options(
                "",
                b"v".to_vec(),
                WriteOptions::new()
                    .only_if_absent()
                    .only_if_present()
                    .with_expected_version(1),
            ),
            Err(KvError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(KvError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
    }
}

mod ttl_and_expiration {
    use super::*;

    #[test]
    fn ttl_before_at_and_after_expiry_boundary() {
        let mut store = store_at(1_000);

        let res = store
            .put_with_options("temp", b"data".to_vec(), WriteOptions::new().with_ttl_ms(500))
            .unwrap();
        assert_eq!(res.version, 1);
        assert_eq!(res.expires_at_ms, Some(1_500));

        store.clock().set_ms(1_499);
        assert!(store.get("temp").unwrap().is_some());
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        store.clock().set_ms(1_500);
        assert_eq!(store.get("temp"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("temp"), Ok(false));

        store.clock().set_ms(2_000);
        assert_eq!(store.get("temp"), Ok(None));
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = store_at(500);

        let res = store
            .put_with_options("zero", b"v1".to_vec(), WriteOptions::new().with_ttl_ms(0))
            .unwrap();
        assert_eq!(res.version, 1);
        assert_eq!(res.expires_at_ms, Some(500));
        assert_eq!(store.get("zero"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());

        store.put("live", b"v1".to_vec()).unwrap();
        let overwrite = store
            .put_with_options("live", b"v2".to_vec(), WriteOptions::new().with_ttl_ms(0))
            .unwrap();
        assert_eq!(overwrite.version, 2);
        assert_eq!(overwrite.expires_at_ms, Some(500));
        assert_eq!(store.get("live"), Ok(None));

        let recreated = store.put("live", b"v3".to_vec()).unwrap();
        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn ttl_and_clock_advance_saturate_on_overflow() {
        let mut store = store_at(u64::MAX - 10);

        let res = store
            .put_with_options("max", b"v".to_vec(), WriteOptions::new().with_ttl_ms(100))
            .unwrap();
        assert_eq!(res.expires_at_ms, Some(u64::MAX));
        assert!(store.get("max").unwrap().is_some());

        let new_time = store.clock().advance_ms(50);
        assert_eq!(new_time, u64::MAX);
        assert_eq!(store.get("max"), Ok(None));
    }

    #[test]
    fn recreating_expired_key_resets_version_to_one() {
        let mut store = store_at(100);

        store.put("k", b"v1".to_vec()).unwrap();
        let second = store
            .put_with_options("k", b"v2".to_vec(), WriteOptions::new().with_ttl_ms(50))
            .unwrap();
        assert_eq!(second.version, 2);

        store.clock().advance_ms(50);
        assert_eq!(store.get("k"), Ok(None));

        let recreated = store.put("k", b"v3".to_vec()).unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(recreated.expires_at_ms, None);
    }

    #[test]
    fn purge_expired_at_base_scope() {
        let mut store = store_at(100);

        store
            .put_with_options("a", b"1".to_vec(), WriteOptions::new().with_ttl_ms(50))
            .unwrap();
        store
            .put_with_options("b", b"2".to_vec(), WriteOptions::new().with_ttl_ms(100))
            .unwrap();
        store.put("c", b"3".to_vec()).unwrap();

        assert_eq!(store.purge_expired(), 0);

        store.clock().advance_ms(50);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 2);

        store.clock().advance_ms(50);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.len(), 1);
        assert_eq!(store.get("c").unwrap().unwrap().value, b"3");
    }

    #[test]
    fn purge_expired_inside_transaction_preserves_shadowing() {
        let mut store = store_at(100);
        store.put("outer_live", b"base".to_vec()).unwrap();
        store
            .put_with_options(
                "outer_exp",
                b"base_exp".to_vec(),
                WriteOptions::new().with_ttl_ms(50),
            )
            .unwrap();

        store.begin();
        store
            .put_with_options(
                "outer_live",
                b"tx_temp".to_vec(),
                WriteOptions::new().with_ttl_ms(50),
            )
            .unwrap();
        store
            .put_with_options(
                "tx_only",
                b"tx_only_val".to_vec(),
                WriteOptions::new().with_ttl_ms(50),
            )
            .unwrap();

        store.clock().advance_ms(50);

        // Both tx entries are expired; outer_exp is outside the active scope.
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);

        // outer_live must stay shadowed even after purge_expired.
        assert_eq!(store.get("outer_live"), Ok(None));
        assert_eq!(store.get("tx_only"), Ok(None));
        assert_eq!(store.len(), 0);

        // Rolling back restores outer_live; outer_exp is still expired in base.
        store.rollback().unwrap();
        assert_eq!(store.get("outer_live").unwrap().unwrap().value, b"base");
        assert_eq!(store.purge_expired(), 1);
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn only_if_absent_on_absent_live_and_expired() {
        let mut store = store_at(1_000);
        let opts = WriteOptions::new().only_if_absent().with_ttl_ms(100);

        let created = store.put_with_options("k", b"v1".to_vec(), opts).unwrap();
        assert_eq!(created.version, 1);

        let err = store.put_with_options("k", b"v2".to_vec(), opts);
        assert_eq!(
            err,
            Err(KvError::KeyAlreadyExists {
                key: "k".to_owned()
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");
        assert_eq!(store.get("k").unwrap().unwrap().version, 1);

        store.clock().advance_ms(100);
        let recreated = store.put_with_options("k", b"v3".to_vec(), opts).unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v3");
    }

    #[test]
    fn only_if_present_on_absent_live_and_expired() {
        let mut store = store_at(1_000);
        let opts = WriteOptions::new().only_if_present();

        assert_eq!(
            store.put_with_options("k", b"v1".to_vec(), opts),
            Err(KvError::KeyNotFound {
                key: "k".to_owned()
            })
        );
        assert_eq!(store.get("k"), Ok(None));

        store
            .put_with_options("k", b"v1".to_vec(), WriteOptions::new().with_ttl_ms(100))
            .unwrap();

        let updated = store.put_with_options("k", b"v2".to_vec(), opts).unwrap();
        assert_eq!(updated.version, 2);
        assert_eq!(updated.expires_at_ms, None);

        store
            .put_with_options("k", b"v3".to_vec(), WriteOptions::new().with_ttl_ms(10))
            .unwrap();
        store.clock().advance_ms(10);

        assert_eq!(
            store.put_with_options("k", b"v4".to_vec(), opts),
            Err(KvError::KeyNotFound {
                key: "k".to_owned()
            })
        );
        assert_eq!(store.get("k"), Ok(None));
    }

    #[test]
    fn expected_version_on_absent_live_and_expired() {
        let mut store = store_at(1_000);

        assert_eq!(
            store.put_with_options("k", b"v1".to_vec(), WriteOptions::new().with_expected_version(1)),
            Err(KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 1,
                actual: None,
            })
        );

        store
            .put_with_options("k", b"v1".to_vec(), WriteOptions::new().with_ttl_ms(100))
            .unwrap();

        assert_eq!(
            store.put_with_options("k", b"v2".to_vec(), WriteOptions::new().with_expected_version(2)),
            Err(KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");

        let updated = store
            .put_with_options(
                "k",
                b"v2".to_vec(),
                WriteOptions::new().with_expected_version(1).with_ttl_ms(50),
            )
            .unwrap();
        assert_eq!(updated.version, 2);

        store.clock().advance_ms(50);
        assert_eq!(
            store.put_with_options("k", b"v3".to_vec(), WriteOptions::new().with_expected_version(2)),
            Err(KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 2,
                actual: None,
            })
        );
    }

    #[test]
    fn combined_preconditions_follow_exact_precedence() {
        let mut store = store_at(1_000);

        // absent + present on absent key -> KeyNotFound (step 3)
        let both = WriteOptions::new().only_if_absent().only_if_present();
        assert_eq!(
            store.put_with_options("k", b"v".to_vec(), both),
            Err(KvError::KeyNotFound {
                key: "k".to_owned()
            })
        );

        // absent + expected_version on absent key -> VersionMismatch (step 4)
        let absent_and_ver = WriteOptions::new()
            .only_if_absent()
            .with_expected_version(1);
        assert_eq!(
            store.put_with_options("k", b"v".to_vec(), absent_and_ver),
            Err(KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 1,
                actual: None,
            })
        );

        // present + expected_version on absent key -> KeyNotFound (step 3 before step 4)
        let present_and_ver = WriteOptions::new()
            .only_if_present()
            .with_expected_version(1);
        assert_eq!(
            store.put_with_options("k", b"v".to_vec(), present_and_ver),
            Err(KvError::KeyNotFound {
                key: "k".to_owned()
            })
        );

        store.put("k", b"v1".to_vec()).unwrap();

        // absent + present + expected_version on live key -> KeyAlreadyExists (step 2)
        let all_three = WriteOptions::new()
            .only_if_absent()
            .only_if_present()
            .with_expected_version(99);
        assert_eq!(
            store.put_with_options("k", b"v2".to_vec(), all_three),
            Err(KvError::KeyAlreadyExists {
                key: "k".to_owned()
            })
        );

        // present + mismatched version on live key -> VersionMismatch (step 4)
        assert_eq!(
            store.put_with_options(
                "k",
                b"v2".to_vec(),
                WriteOptions::new()
                    .only_if_present()
                    .with_expected_version(2),
            ),
            Err(KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 2,
                actual: Some(1),
            })
        );

        // present + matching version succeeds
        let ok = store
            .put_with_options(
                "k",
                b"v2".to_vec(),
                WriteOptions::new()
                    .only_if_present()
                    .with_expected_version(1),
            )
            .unwrap();
        assert_eq!(ok.version, 2);
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn delete_if_version_handles_match_mismatch_absent_and_expired() {
        let mut store = store_at(1_000);

        assert_eq!(
            store.delete_if_version("missing", 1),
            Err(KvError::VersionMismatch {
                key: "missing".to_owned(),
                expected: 1,
                actual: None,
            })
        );

        store
            .put_with_options("k", b"v1".to_vec(), WriteOptions::new().with_ttl_ms(100))
            .unwrap();

        assert_eq!(
            store.delete_if_version("k", 2),
            Err(KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert!(store.get("k").unwrap().is_some());

        assert_eq!(store.delete_if_version("k", 1), Ok(true));
        assert_eq!(store.get("k"), Ok(None));

        store
            .put_with_options("exp", b"v1".to_vec(), WriteOptions::new().with_ttl_ms(50))
            .unwrap();
        store.clock().advance_ms(50);

        assert_eq!(
            store.delete_if_version("exp", 1),
            Err(KvError::VersionMismatch {
                key: "exp".to_owned(),
                expected: 1,
                actual: None,
            })
        );
    }
}

mod prefix_scans {
    use super::*;

    #[test]
    fn scans_lexicographically_with_prefixes_limits_and_expiry() {
        let mut store = store_at(1_000);

        store.put("user:charlie", b"3".to_vec()).unwrap();
        store.put("user:alice", b"1".to_vec()).unwrap();
        store
            .put_with_options(
                "user:bob",
                b"2".to_vec(),
                WriteOptions::new().with_ttl_ms(50),
            )
            .unwrap();
        store.put("order:1", b"o1".to_vec()).unwrap();
        store.put("order:2", b"o2".to_vec()).unwrap();

        let all_keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(
            all_keys,
            vec!["order:1", "order:2", "user:alice", "user:bob", "user:charlie"]
        );

        assert!(store.scan_prefix("", Some(0)).is_empty());

        let limited: Vec<String> = store
            .scan_prefix("user:", Some(2))
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(limited, vec!["user:alice", "user:bob"]);

        store.clock().advance_ms(50);
        let after_expiry: Vec<String> = store
            .scan_prefix("user:", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(after_expiry, vec!["user:alice", "user:charlie"]);
    }

    #[test]
    fn scans_reflect_uncommitted_writes_and_deletes_without_duplicates() {
        let mut store = store_at(1_000);

        store.put("a:1", b"base1".to_vec()).unwrap();
        store.put("a:2", b"base2".to_vec()).unwrap();
        store.put("a:3", b"base3".to_vec()).unwrap();

        store.begin();
        store.put("a:2", b"tx2".to_vec()).unwrap();
        store.delete("a:3").unwrap();
        store.put("a:0", b"tx0".to_vec()).unwrap();
        store
            .put_with_options("a:4", b"exp".to_vec(), WriteOptions::new().with_ttl_ms(0))
            .unwrap();

        let entries = store.scan_prefix("a:", None);
        let pairs: Vec<(String, Vec<u8>, u64)> = entries
            .into_iter()
            .map(|e| (e.key, e.value, e.version))
            .collect();
        assert_eq!(
            pairs,
            vec![
                ("a:0".to_owned(), b"tx0".to_vec(), 1),
                ("a:1".to_owned(), b"base1".to_vec(), 1),
                ("a:2".to_owned(), b"tx2".to_vec(), 2),
            ]
        );

        let limited = store.scan_prefix("a:", Some(2));
        assert_eq!(limited.len(), 2);
        assert_eq!(limited[0].key, "a:0");
        assert_eq!(limited[1].key, "a:1");
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_without_active_transaction_fail() {
        let mut store = store_at(1_000);

        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.transaction_depth(), 0);
    }

    #[test]
    fn single_transaction_read_your_writes_shadowing_and_rollback() {
        let mut store = store_at(1_000);
        store.put("k1", b"base1".to_vec()).unwrap();
        store.put("k2", b"base2".to_vec()).unwrap();

        store.begin();
        assert_eq!(store.transaction_depth(), 1);

        store.put("k1", b"tx1".to_vec()).unwrap();
        assert_eq!(store.delete("k2"), Ok(true));
        store.put("k3", b"tx3".to_vec()).unwrap();

        assert_eq!(store.get("k1").unwrap().unwrap().value, b"tx1");
        assert_eq!(store.get("k1").unwrap().unwrap().version, 2);
        assert_eq!(store.get("k2"), Ok(None));
        assert_eq!(store.get("k3").unwrap().unwrap().value, b"tx3");
        assert_eq!(store.len(), 2);

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("k1").unwrap().unwrap().value, b"base1");
        assert_eq!(store.get("k1").unwrap().unwrap().version, 1);
        assert_eq!(store.get("k2").unwrap().unwrap().value, b"base2");
        assert_eq!(store.get("k3"), Ok(None));
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn nested_depth_two_inner_commit_outer_rollback() {
        let mut store = store_at(1_000);
        store.put("base", b"v0".to_vec()).unwrap();

        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        store.put("outer", b"v1".to_vec()).unwrap();

        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        store.put("inner", b"v2".to_vec()).unwrap();
        store.delete("base").unwrap();

        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("inner").unwrap().unwrap().value, b"v2");
        assert_eq!(store.get("base"), Ok(None));
        assert_eq!(store.len(), 2);

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("base").unwrap().unwrap().value, b"v0");
        assert_eq!(store.get("outer"), Ok(None));
        assert_eq!(store.get("inner"), Ok(None));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn nested_depth_two_inner_rollback_outer_commit() {
        let mut store = store_at(1_000);
        store.put("base", b"v0".to_vec()).unwrap();

        store.begin();
        store.put("outer", b"v1".to_vec()).unwrap();

        store.begin();
        store.put("outer", b"inner_override".to_vec()).unwrap();
        store.put("inner_only", b"temp".to_vec()).unwrap();
        store.delete("base").unwrap();

        assert_eq!(store.get("outer").unwrap().unwrap().value, b"inner_override");
        assert_eq!(store.get("base"), Ok(None));

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("outer").unwrap().unwrap().value, b"v1");
        assert_eq!(store.get("inner_only"), Ok(None));
        assert_eq!(store.get("base").unwrap().unwrap().value, b"v0");

        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("outer").unwrap().unwrap().value, b"v1");
        assert_eq!(store.get("base").unwrap().unwrap().value, b"v0");
        assert_eq!(store.get("inner_only"), Ok(None));
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn nested_depth_three_full_commit_and_mixed_operations() {
        let mut store = store_at(1_000);
        store.put("k", b"l0".to_vec()).unwrap();
        store.put("del_me", b"gone".to_vec()).unwrap();

        store.begin(); // depth 1
        assert_eq!(store.transaction_depth(), 1);
        store.put("k", b"l1".to_vec()).unwrap();
        store.put("d1", b"1".to_vec()).unwrap();

        store.begin(); // depth 2
        assert_eq!(store.transaction_depth(), 2);
        store.put("k", b"l2".to_vec()).unwrap();
        store.delete("del_me").unwrap();

        store.begin(); // depth 3
        assert_eq!(store.transaction_depth(), 3);
        assert_eq!(store.get("k").unwrap().unwrap().version, 3);
        assert_eq!(store.get("del_me"), Ok(None));
        store.put("k", b"l3".to_vec()).unwrap();
        store.put("d3", b"3".to_vec()).unwrap();

        store.commit().unwrap(); // 3 -> 2
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"l3");
        assert_eq!(store.get("k").unwrap().unwrap().version, 4);

        store.commit().unwrap(); // 2 -> 1
        assert_eq!(store.transaction_depth(), 1);

        store.commit().unwrap(); // 1 -> base
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"l3");
        assert_eq!(store.get("k").unwrap().unwrap().version, 4);
        assert_eq!(store.get("d1").unwrap().unwrap().value, b"1");
        assert_eq!(store.get("d3").unwrap().unwrap().value, b"3");
        assert_eq!(store.get("del_me"), Ok(None));
        assert_eq!(store.len(), 3);
    }
}

mod clock_and_errors {
    use super::*;
    use std::error::Error;

    #[test]
    fn system_clock_sanity_check() {
        let clock = SystemClock::new();
        let t1 = clock.now_ms();
        let t2 = clock.now_ms();

        // Sanity check: Unix epoch ms after year 2020 and non-decreasing in normal execution.
        assert!(t1 > 1_577_836_800_000);
        assert!(t2 >= t1);

        let mut store = KvStore::new();
        let res = store.put("sys", b"ok".to_vec()).unwrap();
        assert_eq!(res.version, 1);
        assert_eq!(store.get("sys").unwrap().unwrap().value, b"ok");

        let default_store = KvStore::default();
        assert!(default_store.is_empty());
    }

    #[test]
    fn errors_are_human_readable_and_implement_std_error() {
        let cases: Vec<(KvError, &[&str])> = vec![
            (KvError::EmptyKey, &["empty"]),
            (KvError::NoActiveTransaction, &["transaction"]),
            (
                KvError::VersionMismatch {
                    key: "alpha".to_owned(),
                    expected: 3,
                    actual: Some(2),
                },
                &["alpha", "3", "2"],
            ),
            (
                KvError::VersionMismatch {
                    key: "beta".to_owned(),
                    expected: 1,
                    actual: None,
                },
                &["beta", "1"],
            ),
            (
                KvError::KeyAlreadyExists {
                    key: "gamma".to_owned(),
                },
                &["gamma", "exists"],
            ),
            (
                KvError::KeyNotFound {
                    key: "delta".to_owned(),
                },
                &["delta", "not found"],
            ),
        ];

        for (err, expected_substrings) in cases {
            let msg = err.to_string();
            let err_ref: &dyn Error = &err;
            assert_eq!(err_ref.to_string(), msg);

            for sub in expected_substrings {
                assert!(
                    msg.to_lowercase().contains(&sub.to_lowercase()),
                    "expected '{msg}' to contain '{sub}'"
                );
            }
        }
    }
}
