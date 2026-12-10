use p2_kv_store::{Clock, Entry, KvError, KvStore, ManualClock, SystemClock, WriteMetadata, WriteOptions};

mod basic_operations {
    use super::*;

    #[test]
    fn put_get_overwrite_and_delete_entries() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        assert!(store.is_empty());
        assert_eq!(store.count_live(), 0);
        assert_eq!(store.get("missing").unwrap(), None);

        let meta_v1 = store.put("alpha", b"hello".to_vec()).unwrap();
        assert_eq!(
            meta_v1,
            WriteMetadata {
                version: 1,
                expires_at_ms: None,
            }
        );

        let entry_v1 = store.get("alpha").unwrap().unwrap();
        assert_eq!(
            entry_v1,
            Entry {
                key: "alpha".to_string(),
                value: b"hello".to_vec(),
                version: 1,
                expires_at_ms: None,
            }
        );
        assert!(!store.is_empty());
        assert_eq!(store.count_live(), 1);

        let binary_value = vec![0x00, 0xFF, 0x10, 0xAB];
        let meta_v2 = store.put("alpha", binary_value.clone()).unwrap();
        assert_eq!(meta_v2.version, 2);
        assert_eq!(meta_v2.expires_at_ms, None);

        let entry_v2 = store.get("alpha").unwrap().unwrap();
        assert_eq!(entry_v2.value, binary_value);
        assert_eq!(entry_v2.version, 2);
        assert_eq!(store.count_live(), 1);

        assert!(store.delete("alpha").unwrap());
        assert!(!store.delete("alpha").unwrap());
        assert_eq!(store.get("alpha").unwrap(), None);
        assert!(store.is_empty());
        assert_eq!(store.count_live(), 0);

        let recreated = store.put("alpha", b"fresh".to_vec()).unwrap();
        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn allow_queries_and_clock_control_via_shared_reference() {
        let mut store = KvStore::with_clock(ManualClock::new(500));
        store.put("k", b"v".to_vec()).unwrap();

        let shared_ref: &KvStore<ManualClock> = &store;

        assert_eq!(shared_ref.read_time_ms(), 500);
        assert_eq!(shared_ref.get_clock().advance(250), 750);
        assert_eq!(shared_ref.read_time_ms(), 750);
        shared_ref.get_clock().set(1_000);
        assert_eq!(shared_ref.read_time_ms(), 1_000);
        assert_eq!(shared_ref.get("k").unwrap().unwrap().value, b"v");
        assert_eq!(shared_ref.scan_prefix("", None).len(), 1);
        assert_eq!(shared_ref.count_live(), 1);
        assert!(!shared_ref.is_empty());
        assert_eq!(shared_ref.get_tx_depth(), 0);
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn reject_empty_key_across_point_operations() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        assert_eq!(store.get(""), Err(KvError::EmptyKey));
        assert_eq!(store.put("", b"val".to_vec()), Err(KvError::EmptyKey));
        assert_eq!(
            store.put_with_options("", b"val".to_vec(), WriteOptions::new().require_absent()),
            Err(KvError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(KvError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
    }
}

mod ttl_and_expiration {
    use super::*;

    #[test]
    fn expire_entries_at_exact_boundary_and_reset_version_on_recreate() {
        let mut store = KvStore::with_clock(ManualClock::new(1_000));

        let meta = store
            .put_with_options("session", b"abc".to_vec(), WriteOptions::new().set_ttl_ms(500))
            .unwrap();
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, Some(1_500));

        store.get_clock().set(1_499);
        assert!(store.get("session").unwrap().is_some());
        assert_eq!(store.count_live(), 1);
        assert!(!store.is_empty());

        store.get_clock().set(1_500);
        assert_eq!(store.get("session").unwrap(), None);
        assert_eq!(store.count_live(), 0);
        assert!(store.is_empty());
        assert!(!store.delete("session").unwrap());

        let recreated = store.put("session", b"new".to_vec()).unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(recreated.expires_at_ms, None);
    }

    #[test]
    fn expire_zero_ttl_immediately_and_saturate_overflow() {
        let mut store = KvStore::with_clock(ManualClock::new(2_000));

        let zero_meta = store
            .put_with_options("ephemeral", b"gone".to_vec(), WriteOptions::new().set_ttl_ms(0))
            .unwrap();
        assert_eq!(zero_meta.version, 1);
        assert_eq!(zero_meta.expires_at_ms, Some(2_000));
        assert_eq!(store.get("ephemeral").unwrap(), None);

        store.get_clock().set(u64::MAX - 10);
        let sat_meta = store
            .put_with_options("forever", b"max".to_vec(), WriteOptions::new().set_ttl_ms(100))
            .unwrap();
        assert_eq!(sat_meta.expires_at_ms, Some(u64::MAX));
        assert!(store.get("forever").unwrap().is_some());

        assert_eq!(store.get_clock().advance(100), u64::MAX);
        assert_eq!(store.get("forever").unwrap(), None);
    }

    #[test]
    fn purge_expired_outside_and_inside_transactions_without_exposing_shadowed_keys() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        store.put("outer_live", b"outer".to_vec()).unwrap();
        store
            .put_with_options("base_exp", b"temp".to_vec(), WriteOptions::new().set_ttl_ms(50))
            .unwrap();

        store.get_clock().advance(50);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.count_live(), 1);

        store.begin_tx();
        store
            .put_with_options("outer_live", b"inner".to_vec(), WriteOptions::new().set_ttl_ms(20))
            .unwrap();
        store
            .put_with_options("inner_only", b"tmp".to_vec(), WriteOptions::new().set_ttl_ms(20))
            .unwrap();

        store.get_clock().advance(20);
        assert_eq!(store.get("outer_live").unwrap(), None);
        assert_eq!(store.get("inner_only").unwrap(), None);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.get("outer_live").unwrap(), None);
        assert_eq!(store.count_live(), 0);
        assert!(store.is_empty());

        store.rollback_tx().unwrap();
        let restored = store.get("outer_live").unwrap().unwrap();
        assert_eq!(restored.value, b"outer");
        assert_eq!(restored.version, 1);
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn enforce_only_if_absent_and_only_if_present() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        let err_not_found = store.put_with_options(
            "k",
            b"v1".to_vec(),
            WriteOptions::new().require_present(),
        );
        assert_eq!(
            err_not_found,
            Err(KvError::KeyNotFound {
                key: "k".to_string()
            })
        );
        assert!(store.is_empty());

        let meta = store
            .put_with_options("k", b"v1".to_vec(), WriteOptions::new().require_absent())
            .unwrap();
        assert_eq!(meta.version, 1);

        let err_exists = store.put_with_options(
            "k",
            b"v2".to_vec(),
            WriteOptions::new().require_absent(),
        );
        assert_eq!(
            err_exists,
            Err(KvError::KeyAlreadyExists {
                key: "k".to_string()
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");

        let updated = store
            .put_with_options("k", b"v2".to_vec(), WriteOptions::new().require_present())
            .unwrap();
        assert_eq!(updated.version, 2);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v2");
    }

    #[test]
    fn enforce_expected_version_and_precedence_on_live_absent_and_expired_keys() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        let absent_ver_err = store.put_with_options(
            "item",
            b"v1".to_vec(),
            WriteOptions::new().require_version(1),
        );
        assert_eq!(
            absent_ver_err,
            Err(KvError::VersionMismatch {
                key: "item".to_string(),
                expected: 1,
                actual: None,
            })
        );

        store
            .put_with_options("item", b"v1".to_vec(), WriteOptions::new().set_ttl_ms(50))
            .unwrap();

        let wrong_ver_err = store.put_with_options(
            "item",
            b"v2".to_vec(),
            WriteOptions::new().require_version(2),
        );
        assert_eq!(
            wrong_ver_err,
            Err(KvError::VersionMismatch {
                key: "item".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("item").unwrap().unwrap().value, b"v1");

        let both_flags_live = store.put_with_options(
            "item",
            b"v2".to_vec(),
            WriteOptions::new()
                .require_absent()
                .require_present()
                .require_version(99),
        );
        assert_eq!(
            both_flags_live,
            Err(KvError::KeyAlreadyExists {
                key: "item".to_string()
            })
        );

        let ok_cas = store
            .put_with_options(
                "item",
                b"v2".to_vec(),
                WriteOptions::new()
                    .require_present()
                    .require_version(1)
                    .set_ttl_ms(10),
            )
            .unwrap();
        assert_eq!(ok_cas.version, 2);
        assert_eq!(ok_cas.expires_at_ms, Some(110));

        store.get_clock().advance(10);

        let both_flags_expired = store.put_with_options(
            "item",
            b"v3".to_vec(),
            WriteOptions::new()
                .require_absent()
                .require_present()
                .require_version(2),
        );
        assert_eq!(
            both_flags_expired,
            Err(KvError::KeyNotFound {
                key: "item".to_string()
            })
        );

        let absent_with_version = store.put_with_options(
            "item",
            b"v3".to_vec(),
            WriteOptions::new().require_absent().require_version(2),
        );
        assert_eq!(
            absent_with_version,
            Err(KvError::VersionMismatch {
                key: "item".to_string(),
                expected: 2,
                actual: None,
            })
        );

        let recreated = store
            .put_with_options("item", b"reborn".to_vec(), WriteOptions::new().require_absent())
            .unwrap();
        assert_eq!(recreated.version, 1);
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn delete_only_when_version_matches_live_entry() {
        let mut store = KvStore::with_clock(ManualClock::new(10));

        assert_eq!(
            store.delete_if_version("missing", 1),
            Err(KvError::VersionMismatch {
                key: "missing".to_string(),
                expected: 1,
                actual: None,
            })
        );

        store
            .put_with_options("k", b"v1".to_vec(), WriteOptions::new().set_ttl_ms(50))
            .unwrap();

        assert_eq!(
            store.delete_if_version("k", 2),
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert!(store.get("k").unwrap().is_some());

        assert!(store.delete_if_version("k", 1).unwrap());
        assert_eq!(store.get("k").unwrap(), None);

        store
            .put_with_options("exp", b"v1".to_vec(), WriteOptions::new().set_ttl_ms(20))
            .unwrap();
        store.get_clock().advance(20);

        assert_eq!(
            store.delete_if_version("exp", 1),
            Err(KvError::VersionMismatch {
                key: "exp".to_string(),
                expected: 1,
                actual: None,
            })
        );
    }
}

mod prefix_scans {
    use super::*;

    #[test]
    fn scan_ordered_entries_with_limits_ttl_and_transactions() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        store.put("user:2", b"bob".to_vec()).unwrap();
        store.put("user:1", b"alice".to_vec()).unwrap();
        store.put("order:1", b"o1".to_vec()).unwrap();
        store
            .put_with_options("user:3", b"temp".to_vec(), WriteOptions::new().set_ttl_ms(10))
            .unwrap();

        store.get_clock().advance(10);

        let all_keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(all_keys, vec!["order:1", "user:1", "user:2"]);

        assert!(store.scan_prefix("user:", Some(0)).is_empty());

        let limited: Vec<String> = store
            .scan_prefix("user:", Some(1))
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(limited, vec!["user:1"]);

        store.begin_tx();
        store.put("user:1", b"alice-v2".to_vec()).unwrap();
        store.put("user:0", b"zero".to_vec()).unwrap();
        store.delete("user:2").unwrap();

        let tx_entries = store.scan_prefix("user:", None);
        let tx_pairs: Vec<(String, Vec<u8>, u64)> = tx_entries
            .into_iter()
            .map(|entry| (entry.key, entry.value, entry.version))
            .collect();
        assert_eq!(
            tx_pairs,
            vec![
                ("user:0".to_string(), b"zero".to_vec(), 1),
                ("user:1".to_string(), b"alice-v2".to_vec(), 2),
            ]
        );
    }
}

mod nested_transactions {
    use super::*;

    #[test]
    fn reject_commit_and_rollback_without_active_transaction() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        assert_eq!(store.get_tx_depth(), 0);
        assert_eq!(store.commit_tx(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.rollback_tx(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn support_read_your_writes_and_delete_shadowing() {
        let mut store = KvStore::with_clock(ManualClock::new(0));
        store.put("a", b"base-a".to_vec()).unwrap();
        store.put("b", b"base-b".to_vec()).unwrap();

        store.begin_tx();
        assert_eq!(store.get_tx_depth(), 1);

        store.put("a", b"tx-a".to_vec()).unwrap();
        store.delete("b").unwrap();
        store.put("c", b"tx-c".to_vec()).unwrap();

        assert_eq!(store.get("a").unwrap().unwrap().value, b"tx-a");
        assert_eq!(store.get("a").unwrap().unwrap().version, 2);
        assert_eq!(store.get("b").unwrap(), None);
        assert_eq!(store.get("c").unwrap().unwrap().value, b"tx-c");
        assert_eq!(store.count_live(), 2);

        store.rollback_tx().unwrap();
        assert_eq!(store.get_tx_depth(), 0);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"base-a");
        assert_eq!(store.get("b").unwrap().unwrap().value, b"base-b");
        assert_eq!(store.get("c").unwrap(), None);
        assert_eq!(store.count_live(), 2);
    }

    #[test]
    fn handle_depth_two_and_three_commit_and_rollback_combinations() {
        let mut store = KvStore::with_clock(ManualClock::new(0));
        store.put("k", b"v0".to_vec()).unwrap();

        store.begin_tx();
        store.put("outer", b"1".to_vec()).unwrap();

        store.begin_tx();
        store.put("k", b"v1".to_vec()).unwrap();
        store.put("inner", b"2".to_vec()).unwrap();
        assert_eq!(store.get_tx_depth(), 2);
        store.commit_tx().unwrap();
        assert_eq!(store.get_tx_depth(), 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");
        assert_eq!(store.get("inner").unwrap().unwrap().value, b"2");

        store.rollback_tx().unwrap();
        assert_eq!(store.get_tx_depth(), 0);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v0");
        assert_eq!(store.get("outer").unwrap(), None);
        assert_eq!(store.get("inner").unwrap(), None);

        store.begin_tx();
        store.put("d1", b"one".to_vec()).unwrap();

        store.begin_tx();
        store.put("d2", b"two".to_vec()).unwrap();

        store.begin_tx();
        assert_eq!(store.get_tx_depth(), 3);
        store.put("d3", b"three".to_vec()).unwrap();
        store.delete("d1").unwrap();
        assert_eq!(store.get("d1").unwrap(), None);
        assert_eq!(store.get("d3").unwrap().unwrap().value, b"three");

        store.rollback_tx().unwrap();
        assert_eq!(store.get_tx_depth(), 2);
        assert_eq!(store.get("d1").unwrap().unwrap().value, b"one");
        assert_eq!(store.get("d3").unwrap(), None);

        store.begin_tx();
        store.put("d3_keep", b"kept".to_vec()).unwrap();
        store.commit_tx().unwrap();
        store.commit_tx().unwrap();
        store.commit_tx().unwrap();

        assert_eq!(store.get_tx_depth(), 0);
        assert_eq!(store.get("d1").unwrap().unwrap().value, b"one");
        assert_eq!(store.get("d2").unwrap().unwrap().value, b"two");
        assert_eq!(store.get("d3_keep").unwrap().unwrap().value, b"kept");
    }
}

mod clock_and_errors {
    use super::*;

    #[test]
    fn read_system_clock_and_format_errors() {
        let store = KvStore::new();
        let now_ms = store.read_time_ms();
        assert!(now_ms > 1_700_000_000_000);
        assert!(SystemClock::new().read_ms() >= now_ms);

        let empty_msg = KvError::EmptyKey.to_string();
        assert!(empty_msg.contains("empty"));

        let no_tx_msg = KvError::NoActiveTransaction.to_string();
        assert!(no_tx_msg.contains("transaction"));

        let mismatch_live = KvError::VersionMismatch {
            key: "alpha".to_string(),
            expected: 2,
            actual: Some(5),
        }
        .to_string();
        assert!(mismatch_live.contains("alpha"));
        assert!(mismatch_live.contains("2"));
        assert!(mismatch_live.contains("5"));

        let mismatch_none = KvError::VersionMismatch {
            key: "beta".to_string(),
            expected: 1,
            actual: None,
        }
        .to_string();
        assert!(mismatch_none.contains("beta"));
        assert!(mismatch_none.contains("1"));
        assert!(mismatch_none.contains("none"));

        let exists_msg = KvError::KeyAlreadyExists {
            key: "dup".to_string(),
        }
        .to_string();
        assert!(exists_msg.contains("dup"));

        let not_found_msg = KvError::KeyNotFound {
            key: "ghost".to_string(),
        }
        .to_string();
        assert!(not_found_msg.contains("ghost"));
    }
}
