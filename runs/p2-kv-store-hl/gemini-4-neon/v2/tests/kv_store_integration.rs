use p2_kv_store::{
    KvClock, KvEntry, KvError, KvStore, ManualClock, WriteMetadata, WriteOptions,
};

mod basic_crud {
    use super::*;

    #[test]
    fn stores_and_reads_arbitrary_binary_values() {
        let mut kv_store = make_manual_store(1_000);
        let binary_payload = vec![0x00, 0x01, 0x7f, 0x80, 0xfe, 0xff];

        assert!(kv_store.is_empty());
        assert_eq!(kv_store.len(), 0);

        let write_meta: WriteMetadata = kv_store
            .put("blob:bin", binary_payload.clone())
            .expect("put binary payload should succeed");
        let empty_meta = kv_store
            .put("blob:empty", Vec::<u8>::new())
            .expect("put empty payload should succeed");

        assert_eq!(write_meta.version, 1);
        assert_eq!(write_meta.expires_at_ms, None);
        assert_eq!(empty_meta.version, 1);
        assert_eq!(kv_store.len(), 2);
        assert!(!kv_store.is_empty());

        let binary_entry: KvEntry = kv_store
            .get("blob:bin")
            .expect("get binary payload should succeed")
            .expect("binary entry should exist");
        let empty_entry = kv_store
            .get("blob:empty")
            .expect("get empty payload should succeed")
            .expect("empty entry should exist");

        assert_eq!(binary_entry.key, "blob:bin");
        assert_eq!(binary_entry.value_bytes, binary_payload);
        assert_eq!(binary_entry.version, 1);
        assert_eq!(binary_entry.expires_at_ms, None);
        assert_eq!(empty_entry.value_bytes, Vec::<u8>::new());
    }

    #[test]
    fn increments_version_on_overwrite() {
        let mut kv_store = make_manual_store(1_000);

        let first_meta = kv_store
            .put("config:theme", b"light".to_vec())
            .expect("initial put should succeed");
        let second_meta = kv_store
            .put("config:theme", b"dark".to_vec())
            .expect("second put should succeed");
        let third_meta = kv_store
            .put("config:theme", b"solarized".to_vec())
            .expect("third put should succeed");

        assert_eq!(first_meta.version, 1);
        assert_eq!(second_meta.version, 2);
        assert_eq!(third_meta.version, 3);
        assert_eq!(kv_store.len(), 1);

        let stored_entry = kv_store
            .get("config:theme")
            .expect("get should succeed")
            .expect("entry should exist");

        assert_eq!(stored_entry.value_bytes, b"solarized");
        assert_eq!(stored_entry.version, 3);
    }

    #[test]
    fn deletes_existing_and_absent_keys() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("user:1", b"alice".to_vec())
            .expect("put should succeed");

        let deleted_existing = kv_store
            .delete("user:1")
            .expect("delete existing should succeed");
        let deleted_absent = kv_store
            .delete("user:1")
            .expect("delete absent should succeed");

        assert!(deleted_existing);
        assert!(!deleted_absent);
        assert_eq!(kv_store.len(), 0);
        assert!(kv_store.is_empty());
        assert_eq!(kv_store.get("user:1").expect("get should succeed"), None);

        let recreated_meta = kv_store
            .put("user:1", b"alice-v2".to_vec())
            .expect("recreate after delete should succeed");

        assert_eq!(recreated_meta.version, 1);
    }
}

mod empty_key_validation {
    use super::*;

    #[test]
    fn rejects_empty_key_across_all_key_operations() {
        let mut kv_store = make_manual_store(1_000);

        let get_result = kv_store.get("");
        let put_result = kv_store.put("", b"payload".to_vec());
        let put_with_options_result =
            kv_store.put_with_options("", b"payload".to_vec(), WriteOptions::new());
        let delete_result = kv_store.delete("");
        let delete_if_version_result = kv_store.delete_if_version("", 1);

        assert_eq!(get_result, Err(KvError::EmptyKey));
        assert_eq!(put_result, Err(KvError::EmptyKey));
        assert_eq!(put_with_options_result, Err(KvError::EmptyKey));
        assert_eq!(delete_result, Err(KvError::EmptyKey));
        assert_eq!(delete_if_version_result, Err(KvError::EmptyKey));
    }
}

mod ttl_and_clock {
    use super::*;

    #[test]
    fn expires_entry_at_exact_expiry_boundary() {
        let mut kv_store = make_manual_store(1_000);
        let write_options = WriteOptions::new().with_ttl_ms(500);

        let write_meta = kv_store
            .put_with_options("token:1", b"secret".to_vec(), write_options)
            .expect("put with ttl should succeed");

        assert_eq!(write_meta.version, 1);
        assert_eq!(write_meta.expires_at_ms, Some(1_500));

        kv_store.clock().advance_ms(499);
        let entry_before_boundary = kv_store
            .get("token:1")
            .expect("get before expiry should succeed");

        assert!(entry_before_boundary.is_some());
        assert_eq!(kv_store.len(), 1);

        kv_store.clock().advance_ms(1);
        let entry_at_boundary = kv_store
            .get("token:1")
            .expect("get at expiry boundary should succeed");
        let deleted_expired = kv_store
            .delete("token:1")
            .expect("delete expired key should succeed");

        assert_eq!(entry_at_boundary, None);
        assert!(!deleted_expired);
        assert_eq!(kv_store.len(), 0);
        assert!(kv_store.is_empty());
    }

    #[test]
    fn expires_immediately_when_ttl_is_zero() {
        let mut kv_store = make_manual_store(2_000);
        let write_options = WriteOptions::new().with_ttl_ms(0);

        let write_meta = kv_store
            .put_with_options("ephemeral:0", b"gone".to_vec(), write_options)
            .expect("put with zero ttl should succeed");

        assert_eq!(write_meta.expires_at_ms, Some(2_000));
        assert_eq!(
            kv_store.get("ephemeral:0").expect("get should succeed"),
            None
        );
        assert_eq!(kv_store.len(), 0);
        assert!(kv_store.is_empty());
    }

    #[test]
    fn saturates_ttl_and_clock_advance_near_u64_max() {
        let mut kv_store = make_manual_store(u64::MAX - 10);
        let write_options = WriteOptions::new().with_ttl_ms(50);

        let write_meta = kv_store
            .put_with_options("max:key", b"edge".to_vec(), write_options)
            .expect("put near u64::MAX should succeed");

        assert_eq!(write_meta.expires_at_ms, Some(u64::MAX));

        let mid_timestamp = kv_store.clock().advance_ms(5);
        assert_eq!(mid_timestamp, u64::MAX - 5);
        assert!(
            kv_store
                .get("max:key")
                .expect("get should succeed")
                .is_some()
        );

        let saturated_timestamp = kv_store.clock().advance_ms(100);
        assert_eq!(saturated_timestamp, u64::MAX);
        assert_eq!(kv_store.get("max:key").expect("get should succeed"), None);
    }

    #[test]
    fn controls_manual_clock_through_shared_store_reference() {
        let mut kv_store = make_manual_store(100);
        let write_options = WriteOptions::new().with_ttl_ms(200);
        kv_store
            .put_with_options("cache:item", b"fresh".to_vec(), write_options)
            .expect("put should succeed");

        let shared_store: &KvStore<ManualClock> = &kv_store;
        shared_store.clock().set_time_ms(250);

        assert_eq!(shared_store.clock().now_ms(), 250);
        assert!(
            shared_store
                .get("cache:item")
                .expect("get should succeed")
                .is_some()
        );

        shared_store.clock().set_time_ms(300);

        assert_eq!(shared_store.clock().now_ms(), 300);
        assert_eq!(
            shared_store.get("cache:item").expect("get should succeed"),
            None
        );
    }

    #[test]
    fn resets_version_to_one_when_recreating_expired_key() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("lease:1", b"v1".to_vec())
            .expect("first put should succeed");
        let second_meta = kv_store
            .put_with_options(
                "lease:1",
                b"v2".to_vec(),
                WriteOptions::new().with_ttl_ms(100),
            )
            .expect("second put should succeed");

        assert_eq!(second_meta.version, 2);

        kv_store.clock().advance_ms(100);
        let recreated_meta = kv_store
            .put("lease:1", b"reborn".to_vec())
            .expect("recreate after expiry should succeed");

        assert_eq!(recreated_meta.version, 1);
        assert_eq!(recreated_meta.expires_at_ms, None);
    }

    #[test]
    fn purges_expired_entries_outside_transaction() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("keep:live", b"stay".to_vec())
            .expect("put live key should succeed");
        kv_store
            .put_with_options(
                "drop:1",
                b"old1".to_vec(),
                WriteOptions::new().with_ttl_ms(100),
            )
            .expect("put expiring key 1 should succeed");
        kv_store
            .put_with_options(
                "drop:2",
                b"old2".to_vec(),
                WriteOptions::new().with_ttl_ms(200),
            )
            .expect("put expiring key 2 should succeed");

        kv_store.clock().advance_ms(200);
        let first_purged_count = kv_store.purge_expired();
        let second_purged_count = kv_store.purge_expired();

        assert_eq!(first_purged_count, 2);
        assert_eq!(second_purged_count, 0);
        assert_eq!(kv_store.len(), 1);
        assert!(
            kv_store
                .get("keep:live")
                .expect("get live key should succeed")
                .is_some()
        );
    }

    #[test]
    fn purges_expired_entries_inside_transaction_without_exposing_shadowed_outer_entry() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("session:shared", b"outer-value".to_vec())
            .expect("put outer entry should succeed");
        kv_store
            .put_with_options(
                "session:outer-live",
                b"still-live".to_vec(),
                WriteOptions::new().with_ttl_ms(500),
            )
            .expect("put outer live entry should succeed");

        kv_store.begin_transaction();
        kv_store
            .put_with_options(
                "session:shared",
                b"inner-expiring".to_vec(),
                WriteOptions::new().with_ttl_ms(50),
            )
            .expect("overwrite in transaction should succeed");
        kv_store
            .put_with_options(
                "session:inner-only",
                b"inner-temp".to_vec(),
                WriteOptions::new().with_ttl_ms(50),
            )
            .expect("insert in transaction should succeed");

        kv_store.clock().advance_ms(60);
        let purged_count = kv_store.purge_expired();

        assert_eq!(purged_count, 2);
        assert_eq!(
            kv_store
                .get("session:shared")
                .expect("get shadowed key should succeed"),
            None
        );
        assert_eq!(
            kv_store
                .get("session:inner-only")
                .expect("get inner key should succeed"),
            None
        );
        assert!(
            kv_store
                .get("session:outer-live")
                .expect("get outer live key should succeed")
                .is_some()
        );

        kv_store
            .commit_transaction()
            .expect("commit transaction should succeed");

        assert_eq!(
            kv_store
                .get("session:shared")
                .expect("get after commit should succeed"),
            None
        );
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn only_if_absent_handles_absent_live_and_expired_keys() {
        let mut kv_store = make_manual_store(1_000);

        let created_meta = kv_store
            .put_with_options(
                "lock:job",
                b"owner-a".to_vec(),
                WriteOptions::new().with_ttl_ms(100).only_if_absent(),
            )
            .expect("only_if_absent should succeed for absent key");

        assert_eq!(created_meta.version, 1);

        let conflict_result = kv_store.put_with_options(
            "lock:job",
            b"owner-b".to_vec(),
            WriteOptions::new().only_if_absent(),
        );

        assert_eq!(
            conflict_result,
            Err(KvError::KeyAlreadyExists {
                key: "lock:job".to_string(),
            })
        );

        let unchanged_entry = kv_store
            .get("lock:job")
            .expect("get should succeed")
            .expect("lock should remain held by owner-a");

        assert_eq!(unchanged_entry.value_bytes, b"owner-a");
        assert_eq!(unchanged_entry.version, 1);

        kv_store.clock().advance_ms(100);
        let reacquired_meta = kv_store
            .put_with_options(
                "lock:job",
                b"owner-b".to_vec(),
                WriteOptions::new().only_if_absent(),
            )
            .expect("only_if_absent should succeed after expiry");

        assert_eq!(reacquired_meta.version, 1);
        assert_eq!(
            kv_store
                .get("lock:job")
                .expect("get should succeed")
                .expect("reacquired lock should exist")
                .value_bytes,
            b"owner-b"
        );
    }

    #[test]
    fn only_if_present_handles_absent_live_and_expired_keys() {
        let mut kv_store = make_manual_store(1_000);

        let absent_result = kv_store.put_with_options(
            "profile:1",
            b"draft".to_vec(),
            WriteOptions::new().only_if_present(),
        );

        assert_eq!(
            absent_result,
            Err(KvError::KeyNotFound {
                key: "profile:1".to_string(),
            })
        );
        assert_eq!(kv_store.get("profile:1").expect("get should succeed"), None);

        kv_store
            .put_with_options(
                "profile:1",
                b"initial".to_vec(),
                WriteOptions::new().with_ttl_ms(100),
            )
            .expect("initial put should succeed");

        let updated_meta = kv_store
            .put_with_options(
                "profile:1",
                b"updated".to_vec(),
                WriteOptions::new().with_ttl_ms(100).only_if_present(),
            )
            .expect("only_if_present should succeed for live key");

        assert_eq!(updated_meta.version, 2);

        kv_store.clock().advance_ms(100);
        let expired_result = kv_store.put_with_options(
            "profile:1",
            b"late-update".to_vec(),
            WriteOptions::new().only_if_present(),
        );

        assert_eq!(
            expired_result,
            Err(KvError::KeyNotFound {
                key: "profile:1".to_string(),
            })
        );
        assert_eq!(kv_store.get("profile:1").expect("get should succeed"), None);
    }

    #[test]
    fn expected_version_checks_absent_live_and_expired_keys() {
        let mut kv_store = make_manual_store(1_000);

        let absent_result = kv_store.put_with_options(
            "counter:1",
            b"1".to_vec(),
            WriteOptions::new().with_expected_version(1),
        );

        assert_eq!(
            absent_result,
            Err(KvError::VersionMismatch {
                key: "counter:1".to_string(),
                expected_version: 1,
                actual_version: None,
            })
        );

        kv_store
            .put("counter:1", b"1".to_vec())
            .expect("initial put should succeed");

        let mismatch_result = kv_store.put_with_options(
            "counter:1",
            b"wrong".to_vec(),
            WriteOptions::new().with_expected_version(2),
        );

        assert_eq!(
            mismatch_result,
            Err(KvError::VersionMismatch {
                key: "counter:1".to_string(),
                expected_version: 2,
                actual_version: Some(1),
            })
        );

        let unchanged_entry = kv_store
            .get("counter:1")
            .expect("get should succeed")
            .expect("entry should remain intact");

        assert_eq!(unchanged_entry.value_bytes, b"1");
        assert_eq!(unchanged_entry.version, 1);

        let matched_meta = kv_store
            .put_with_options(
                "counter:1",
                b"2".to_vec(),
                WriteOptions::new()
                    .with_ttl_ms(100)
                    .with_expected_version(1),
            )
            .expect("matching expected_version should succeed");

        assert_eq!(matched_meta.version, 2);

        kv_store.clock().advance_ms(100);
        let expired_result = kv_store.put_with_options(
            "counter:1",
            b"3".to_vec(),
            WriteOptions::new().with_expected_version(2),
        );

        assert_eq!(
            expired_result,
            Err(KvError::VersionMismatch {
                key: "counter:1".to_string(),
                expected_version: 2,
                actual_version: None,
            })
        );
    }

    #[test]
    fn enforces_precondition_precedence_order() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("doc:1", b"original".to_vec())
            .expect("seed put should succeed");

        let make_all_conditions = || {
            WriteOptions::new()
                .only_if_absent()
                .only_if_present()
                .with_expected_version(99)
        };

        let empty_key_error = kv_store.put_with_options("", b"x".to_vec(), make_all_conditions());
        let absent_beats_present_and_version =
            kv_store.put_with_options("doc:1", b"x".to_vec(), make_all_conditions());
        let present_beats_version =
            kv_store.put_with_options("doc:missing", b"x".to_vec(), make_all_conditions());
        let version_checked_after_present = kv_store.put_with_options(
            "doc:1",
            b"x".to_vec(),
            WriteOptions::new()
                .only_if_present()
                .with_expected_version(99),
        );

        assert_eq!(empty_key_error, Err(KvError::EmptyKey));
        assert_eq!(
            absent_beats_present_and_version,
            Err(KvError::KeyAlreadyExists {
                key: "doc:1".to_string(),
            })
        );
        assert_eq!(
            present_beats_version,
            Err(KvError::KeyNotFound {
                key: "doc:missing".to_string(),
            })
        );
        assert_eq!(
            version_checked_after_present,
            Err(KvError::VersionMismatch {
                key: "doc:1".to_string(),
                expected_version: 99,
                actual_version: Some(1),
            })
        );

        let preserved_entry = kv_store
            .get("doc:1")
            .expect("get should succeed")
            .expect("original entry should remain unchanged");

        assert_eq!(preserved_entry.value_bytes, b"original");
        assert_eq!(preserved_entry.version, 1);
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn deletes_entry_when_expected_version_matches() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("order:1", b"pending".to_vec())
            .expect("first put should succeed");
        let second_meta = kv_store
            .put("order:1", b"paid".to_vec())
            .expect("second put should succeed");

        let deleted = kv_store
            .delete_if_version("order:1", second_meta.version)
            .expect("conditional delete with matching version should succeed");

        assert!(deleted);
        assert_eq!(kv_store.get("order:1").expect("get should succeed"), None);
    }

    #[test]
    fn rejects_mismatched_version_without_deleting_entry() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("order:2", b"open".to_vec())
            .expect("put should succeed");

        let mismatch_result = kv_store.delete_if_version("order:2", 5);

        assert_eq!(
            mismatch_result,
            Err(KvError::VersionMismatch {
                key: "order:2".to_string(),
                expected_version: 5,
                actual_version: Some(1),
            })
        );

        let remaining_entry = kv_store
            .get("order:2")
            .expect("get should succeed")
            .expect("entry should still exist");

        assert_eq!(remaining_entry.value_bytes, b"open");
        assert_eq!(remaining_entry.version, 1);
    }

    #[test]
    fn rejects_absent_and_expired_keys_with_none_actual_version() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put_with_options(
                "order:expiring",
                b"temp".to_vec(),
                WriteOptions::new().with_ttl_ms(100),
            )
            .expect("put expiring entry should succeed");

        let absent_result = kv_store.delete_if_version("order:missing", 1);

        assert_eq!(
            absent_result,
            Err(KvError::VersionMismatch {
                key: "order:missing".to_string(),
                expected_version: 1,
                actual_version: None,
            })
        );

        kv_store.clock().advance_ms(100);
        let expired_result = kv_store.delete_if_version("order:expiring", 1);

        assert_eq!(
            expired_result,
            Err(KvError::VersionMismatch {
                key: "order:expiring".to_string(),
                expected_version: 1,
                actual_version: None,
            })
        );
    }
}

mod prefix_scans {
    use super::*;

    #[test]
    fn scans_all_live_keys_in_lexicographical_order_with_empty_prefix() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("zeta", b"3".to_vec())
            .expect("put zeta should succeed");
        kv_store
            .put("alpha", b"1".to_vec())
            .expect("put alpha should succeed");
        kv_store
            .put("middle", b"2".to_vec())
            .expect("put middle should succeed");

        let scanned_entries = kv_store.scan_prefix("", None);
        let scanned_keys: Vec<&str> = scanned_entries
            .iter()
            .map(|entry| entry.key.as_str())
            .collect();

        assert_eq!(scanned_keys, vec!["alpha", "middle", "zeta"]);
    }

    #[test]
    fn filters_by_prefix_and_respects_zero_and_finite_limits() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("user:3", b"carol".to_vec())
            .expect("put user:3 should succeed");
        kv_store
            .put("order:1", b"ord".to_vec())
            .expect("put order:1 should succeed");
        kv_store
            .put("user:1", b"alice".to_vec())
            .expect("put user:1 should succeed");
        kv_store
            .put("user:2", b"bob".to_vec())
            .expect("put user:2 should succeed");

        let all_users = kv_store.scan_prefix("user:", None);
        let limited_users = kv_store.scan_prefix("user:", Some(2));
        let zero_limit_users = kv_store.scan_prefix("user:", Some(0));

        let all_user_keys: Vec<&str> = all_users.iter().map(|entry| entry.key.as_str()).collect();
        let limited_user_keys: Vec<&str> = limited_users
            .iter()
            .map(|entry| entry.key.as_str())
            .collect();

        assert_eq!(all_user_keys, vec!["user:1", "user:2", "user:3"]);
        assert_eq!(limited_user_keys, vec!["user:1", "user:2"]);
        assert!(zero_limit_users.is_empty());
    }

    #[test]
    fn excludes_expired_and_deleted_keys_and_merges_uncommitted_writes() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("item:1", b"base-1".to_vec())
            .expect("put item:1 should succeed");
        kv_store
            .put("item:2", b"base-2".to_vec())
            .expect("put item:2 should succeed");
        kv_store
            .put("item:3", b"base-3".to_vec())
            .expect("put item:3 should succeed");
        kv_store
            .put_with_options(
                "item:4",
                b"expiring-4".to_vec(),
                WriteOptions::new().with_ttl_ms(50),
            )
            .expect("put item:4 should succeed");

        kv_store.begin_transaction();
        kv_store
            .put("item:0", b"tx-0".to_vec())
            .expect("insert item:0 in tx should succeed");
        kv_store
            .put("item:2", b"tx-2".to_vec())
            .expect("overwrite item:2 in tx should succeed");
        kv_store
            .delete("item:3")
            .expect("delete item:3 in tx should succeed");

        kv_store.clock().advance_ms(60);
        let scanned_entries = kv_store.scan_prefix("item:", None);

        let scanned_keys: Vec<&str> = scanned_entries
            .iter()
            .map(|entry| entry.key.as_str())
            .collect();

        assert_eq!(scanned_keys, vec!["item:0", "item:1", "item:2"]);
        assert_eq!(scanned_entries[2].value_bytes, b"tx-2");
        assert_eq!(scanned_entries[2].version, 2);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn rejects_commit_and_rollback_without_active_transaction() {
        let mut kv_store = make_manual_store(1_000);

        assert_eq!(kv_store.transaction_depth(), 0);
        assert_eq!(
            kv_store.commit_transaction(),
            Err(KvError::NoActiveTransaction)
        );
        assert_eq!(
            kv_store.rollback_transaction(),
            Err(KvError::NoActiveTransaction)
        );
    }

    #[test]
    fn supports_read_your_writes_delete_shadowing_and_commit() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("acct:a", b"100".to_vec())
            .expect("seed acct:a should succeed");
        kv_store
            .put("acct:b", b"200".to_vec())
            .expect("seed acct:b should succeed");

        kv_store.begin_transaction();
        assert_eq!(kv_store.transaction_depth(), 1);

        kv_store
            .put("acct:a", b"150".to_vec())
            .expect("update acct:a in tx should succeed");
        let deleted_b = kv_store
            .delete("acct:b")
            .expect("delete acct:b in tx should succeed");
        kv_store
            .put("acct:c", b"50".to_vec())
            .expect("insert acct:c in tx should succeed");

        assert!(deleted_b);
        assert_eq!(kv_store.len(), 2);
        assert_eq!(
            kv_store
                .get("acct:a")
                .expect("get acct:a should succeed")
                .expect("acct:a should exist")
                .value_bytes,
            b"150"
        );
        assert_eq!(
            kv_store.get("acct:b").expect("get acct:b should succeed"),
            None
        );

        kv_store
            .commit_transaction()
            .expect("commit should succeed");

        assert_eq!(kv_store.transaction_depth(), 0);
        assert_eq!(kv_store.len(), 2);
        assert_eq!(
            kv_store
                .get("acct:a")
                .expect("get acct:a after commit should succeed")
                .expect("acct:a should be committed")
                .value_bytes,
            b"150"
        );
        assert_eq!(
            kv_store
                .get("acct:b")
                .expect("get acct:b after commit should succeed"),
            None
        );
        assert_eq!(
            kv_store
                .get("acct:c")
                .expect("get acct:c after commit should succeed")
                .expect("acct:c should be committed")
                .value_bytes,
            b"50"
        );
    }

    #[test]
    fn restores_prior_state_on_single_level_rollback() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("cfg:mode", b"safe".to_vec())
            .expect("seed cfg:mode should succeed");

        kv_store.begin_transaction();
        kv_store
            .put("cfg:mode", b"fast".to_vec())
            .expect("overwrite in tx should succeed");
        kv_store
            .put("cfg:extra", b"temp".to_vec())
            .expect("insert in tx should succeed");
        kv_store
            .delete("cfg:mode")
            .expect("delete in tx should succeed");

        kv_store
            .rollback_transaction()
            .expect("rollback should succeed");

        assert_eq!(kv_store.transaction_depth(), 0);
        assert_eq!(kv_store.len(), 1);
        assert_eq!(
            kv_store
                .get("cfg:mode")
                .expect("get cfg:mode should succeed")
                .expect("cfg:mode should be restored")
                .value_bytes,
            b"safe"
        );
        assert_eq!(
            kv_store
                .get("cfg:extra")
                .expect("get cfg:extra should succeed"),
            None
        );
    }

    #[test]
    fn nested_inner_commit_then_outer_rollback_discards_all_changes() {
        let mut kv_store = make_manual_store(1_000);

        kv_store.begin_transaction();
        kv_store
            .put("tx:shared", b"outer".to_vec())
            .expect("outer put should succeed");

        kv_store.begin_transaction();
        assert_eq!(kv_store.transaction_depth(), 2);

        kv_store
            .put("tx:shared", b"inner".to_vec())
            .expect("inner overwrite should succeed");
        kv_store
            .put("tx:inner", b"nested".to_vec())
            .expect("inner insert should succeed");

        kv_store
            .commit_transaction()
            .expect("inner commit should succeed");
        assert_eq!(kv_store.transaction_depth(), 1);
        assert_eq!(
            kv_store
                .get("tx:shared")
                .expect("get tx:shared should succeed")
                .expect("inner write should be visible in outer tx")
                .value_bytes,
            b"inner"
        );
        assert!(
            kv_store
                .get("tx:inner")
                .expect("get tx:inner should succeed")
                .is_some()
        );

        kv_store
            .rollback_transaction()
            .expect("outer rollback should succeed");

        assert_eq!(kv_store.transaction_depth(), 0);
        assert!(kv_store.is_empty());
        assert_eq!(
            kv_store
                .get("tx:shared")
                .expect("get tx:shared should succeed"),
            None
        );
        assert_eq!(
            kv_store.get("tx:inner").expect("get tx:inner should succeed"),
            None
        );
    }

    #[test]
    fn nested_inner_rollback_then_outer_commit_preserves_outer_changes_only() {
        let mut kv_store = make_manual_store(1_000);
        kv_store
            .put("doc:keep", b"base".to_vec())
            .expect("seed put should succeed");

        kv_store.begin_transaction();
        kv_store
            .put("doc:keep", b"outer".to_vec())
            .expect("outer overwrite should succeed");
        kv_store
            .put("doc:outer", b"kept".to_vec())
            .expect("outer insert should succeed");

        kv_store.begin_transaction();
        kv_store
            .delete("doc:keep")
            .expect("inner delete should succeed");
        kv_store
            .put("doc:inner", b"discarded".to_vec())
            .expect("inner insert should succeed");

        kv_store
            .rollback_transaction()
            .expect("inner rollback should succeed");

        assert_eq!(kv_store.transaction_depth(), 1);
        assert_eq!(
            kv_store
                .get("doc:keep")
                .expect("get doc:keep should succeed")
                .expect("outer overwrite should survive inner rollback")
                .value_bytes,
            b"outer"
        );
        assert_eq!(
            kv_store
                .get("doc:inner")
                .expect("get doc:inner should succeed"),
            None
        );

        kv_store
            .commit_transaction()
            .expect("outer commit should succeed");

        assert_eq!(kv_store.transaction_depth(), 0);
        assert_eq!(kv_store.len(), 2);
        assert_eq!(
            kv_store
                .get("doc:keep")
                .expect("get doc:keep after commit should succeed")
                .expect("doc:keep should persist")
                .value_bytes,
            b"outer"
        );
        assert_eq!(
            kv_store
                .get("doc:outer")
                .expect("get doc:outer after commit should succeed")
                .expect("doc:outer should persist")
                .value_bytes,
            b"kept"
        );
    }

    #[test]
    fn three_level_nested_transactions_isolate_and_commit_layers() {
        let mut kv_store = make_manual_store(1_000);

        kv_store.begin_transaction();
        kv_store
            .put("level:1", b"one".to_vec())
            .expect("level 1 put should succeed");

        kv_store.begin_transaction();
        kv_store
            .put("level:2", b"two".to_vec())
            .expect("level 2 put should succeed");

        kv_store.begin_transaction();
        assert_eq!(kv_store.transaction_depth(), 3);
        kv_store
            .put("level:3-discarded", b"three".to_vec())
            .expect("level 3 put should succeed");
        kv_store
            .delete("level:1")
            .expect("level 3 delete should succeed");
        assert_eq!(
            kv_store.get("level:1").expect("get level:1 should succeed"),
            None
        );

        kv_store
            .rollback_transaction()
            .expect("level 3 rollback should succeed");
        assert_eq!(kv_store.transaction_depth(), 2);
        assert!(
            kv_store
                .get("level:1")
                .expect("level:1 should be restored")
                .is_some()
        );
        assert_eq!(
            kv_store
                .get("level:3-discarded")
                .expect("get level:3-discarded should succeed"),
            None
        );

        kv_store.begin_transaction();
        assert_eq!(kv_store.transaction_depth(), 3);
        kv_store
            .put("level:3-committed", b"final".to_vec())
            .expect("second level 3 put should succeed");

        kv_store
            .commit_transaction()
            .expect("level 3 commit should succeed");
        kv_store
            .commit_transaction()
            .expect("level 2 commit should succeed");
        kv_store
            .commit_transaction()
            .expect("level 1 commit should succeed");

        assert_eq!(kv_store.transaction_depth(), 0);
        assert_eq!(kv_store.len(), 3);
        assert!(
            kv_store
                .get("level:1")
                .expect("get level:1 should succeed")
                .is_some()
        );
        assert!(
            kv_store
                .get("level:2")
                .expect("get level:2 should succeed")
                .is_some()
        );
        assert_eq!(
            kv_store
                .get("level:3-committed")
                .expect("get level:3-committed should succeed")
                .expect("level:3-committed should persist")
                .value_bytes,
            b"final"
        );
    }
}

mod system_clock_and_error_display {
    use super::*;

    #[test]
    fn system_clock_returns_nonzero_timestamp_on_default_store() {
        let kv_store = KvStore::new();
        let current_timestamp_ms = kv_store.clock().now_ms();

        assert!(current_timestamp_ms > 0);
    }

    #[test]
    fn formats_all_kv_error_variants_for_display() {
        let error_variants = [
            KvError::EmptyKey,
            KvError::NoActiveTransaction,
            KvError::VersionMismatch {
                key: "acct:1".to_string(),
                expected_version: 3,
                actual_version: Some(2),
            },
            KvError::VersionMismatch {
                key: "acct:2".to_string(),
                expected_version: 1,
                actual_version: None,
            },
            KvError::KeyAlreadyExists {
                key: "acct:3".to_string(),
            },
            KvError::KeyNotFound {
                key: "acct:4".to_string(),
            },
        ];

        for kv_error in &error_variants {
            let error_ref: &dyn std::error::Error = kv_error;
            let rendered_message = error_ref.to_string();

            assert!(!rendered_message.is_empty());
        }

        assert!(error_variants[2].to_string().contains("acct:1"));
        assert!(error_variants[3].to_string().contains("acct:2"));
        assert!(error_variants[4].to_string().contains("acct:3"));
        assert!(error_variants[5].to_string().contains("acct:4"));
    }
}

fn make_manual_store(initial_ms: u64) -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(initial_ms))
}
