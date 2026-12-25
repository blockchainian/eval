use std::error::Error;

use p2_kv_store::{
    Clock, Entry, KvError, KvResult, KvStore, ManualClock, SystemClock, WriteMetadata, WriteOptions,
};

fn store_at(initial_ms: u64) -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(initial_ms))
}

fn entry_keys(entries: &[Entry]) -> Vec<&str> {
    entries.iter().map(|entry| entry.key.as_str()).collect()
}

mod basic_operations {
    use super::*;

    #[test]
    fn put_get_and_overwrite_increments_version() {
        let mut store = store_at(1_000);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);

        let first_meta: WriteMetadata = store.put("greeting", b"hello").unwrap();
        assert_eq!(first_meta.version, 1);
        assert_eq!(first_meta.expires_at_ms, None);
        assert!(!store.is_empty());
        assert_eq!(store.len(), 1);

        let fetched: Entry = store.get("greeting").unwrap().expect("key should exist");
        assert_eq!(fetched.key, "greeting");
        assert_eq!(fetched.value, b"hello");
        assert_eq!(fetched.version, 1);
        assert_eq!(fetched.expires_at_ms, None);

        let second_meta = store.put("greeting", b"world").unwrap();
        assert_eq!(second_meta.version, 2);
        assert_eq!(second_meta.expires_at_ms, None);
        assert_eq!(store.len(), 1);

        let updated = store.get("greeting").unwrap().expect("key should exist");
        assert_eq!(updated.value, b"world");
        assert_eq!(updated.version, 2);
    }

    #[test]
    fn stores_arbitrary_binary_bytes() {
        let mut store = store_at(1_000);
        let binary_payload = vec![0x00, 0xFF, 0xFE, 0x01, 0x80, 0x00, 0x7F];

        store.put("blob", binary_payload.clone()).unwrap();
        store.put("empty_bytes", Vec::<u8>::new()).unwrap();

        let blob_entry = store.get("blob").unwrap().expect("blob should exist");
        assert_eq!(blob_entry.value, binary_payload);

        let empty_entry = store
            .get("empty_bytes")
            .unwrap()
            .expect("empty byte slice should be stored");
        assert!(empty_entry.value.is_empty());
    }

    #[test]
    fn delete_present_and_absent_keys_and_resets_version_on_recreate() {
        let mut store = store_at(1_000);
        store.put("session", b"v1").unwrap();
        store.put("session", b"v2").unwrap();

        let removed = store.delete("session").unwrap();
        assert!(removed);
        assert!(store.get("session").unwrap().is_none());
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);

        let removed_again = store.delete("session").unwrap();
        assert!(!removed_again);

        let missing_removed = store.delete("never_existed").unwrap();
        assert!(!missing_removed);

        let recreated_meta = store.put("session", b"fresh").unwrap();
        assert_eq!(recreated_meta.version, 1);
    }

    #[test]
    fn queries_and_clock_control_work_through_shared_reference() {
        let mut store = store_at(5_000);
        store.put("alpha", b"1").unwrap();
        store.put("beta", b"2").unwrap();

        let shared_store: &KvStore<ManualClock> = &store;
        let fetched = shared_store.get("alpha").unwrap();
        let scanned = shared_store.scan_prefix("", None);
        let count = shared_store.len();
        let empty = shared_store.is_empty();
        let depth = shared_store.transaction_depth();

        assert!(fetched.is_some());
        assert_eq!(entry_keys(&scanned), vec!["alpha", "beta"]);
        assert_eq!(count, 2);
        assert!(!empty);
        assert_eq!(depth, 0);

        assert_eq!(shared_store.clock().now_ms(), 5_000);
        let advanced = shared_store.clock().advance_ms(250);
        assert_eq!(advanced, 5_250);
        shared_store.clock().set_ms(9_000);
        assert_eq!(shared_store.clock().now_ms(), 9_000);
    }
}

mod empty_key_validation {
    use super::*;

    #[test]
    fn rejects_empty_key_across_point_operations() {
        let mut store = store_at(1_000);

        let get_result: KvResult<Option<Entry>> = store.get("");
        let put_result = store.put("", b"payload");
        let put_opts_result = store.put_with_options("", b"payload", WriteOptions::default());
        let delete_result = store.delete("");
        let cond_delete_result = store.delete_if_version("", 1);

        assert_eq!(get_result, Err(KvError::EmptyKey));
        assert_eq!(put_result, Err(KvError::EmptyKey));
        assert_eq!(put_opts_result, Err(KvError::EmptyKey));
        assert_eq!(delete_result, Err(KvError::EmptyKey));
        assert_eq!(cond_delete_result, Err(KvError::EmptyKey));
    }
}

mod ttl_and_expiration {
    use super::*;

    #[test]
    fn entry_is_visible_before_expiry_and_absent_at_exact_boundary() {
        let mut store = store_at(1_000);
        let options = WriteOptions::new().with_ttl_ms(500);

        let meta = store.put_with_options("token", b"abc", options).unwrap();
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, Some(1_500));

        store.clock().set_ms(1_499);
        let before_expiry = store.get("token").unwrap();
        assert!(before_expiry.is_some());
        assert_eq!(before_expiry.unwrap().expires_at_ms, Some(1_500));
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        store.clock().advance_ms(1);
        assert_eq!(store.clock().now_ms(), 1_500);
        assert!(store.get("token").unwrap().is_none());
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(!store.delete("token").unwrap());
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = store_at(2_000);
        let options = WriteOptions::new().with_ttl_ms(0);

        let meta = store.put_with_options("ephemeral", b"gone", options).unwrap();
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, Some(2_000));

        assert!(store.get("ephemeral").unwrap().is_none());
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(store.scan_prefix("", None).is_empty());
        assert!(!store.delete("ephemeral").unwrap());
    }

    #[test]
    fn clock_advance_and_ttl_addition_saturate_at_u64_max() {
        let mut store = store_at(1_000);
        let options = WriteOptions::new().with_ttl_ms(u64::MAX);

        let meta = store.put_with_options("far_future", b"ok", options).unwrap();
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert!(store.get("far_future").unwrap().is_some());

        let saturated_now = store.clock().advance_ms(u64::MAX);
        assert_eq!(saturated_now, u64::MAX);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert!(store.get("far_future").unwrap().is_none());
    }

    #[test]
    fn recreating_expired_key_resets_version_to_one() {
        let mut store = store_at(1_000);
        store.put("cache_key", b"first").unwrap();
        let second_meta = store
            .put_with_options("cache_key", b"second", WriteOptions::new().with_ttl_ms(100))
            .unwrap();
        assert_eq!(second_meta.version, 2);

        store.clock().advance_ms(100);
        assert!(store.get("cache_key").unwrap().is_none());

        let recreated_meta = store.put("cache_key", b"third").unwrap();
        assert_eq!(recreated_meta.version, 1);
        assert_eq!(recreated_meta.expires_at_ms, None);

        let entry = store.get("cache_key").unwrap().expect("recreated key should exist");
        assert_eq!(entry.value, b"third");
        assert_eq!(entry.version, 1);
    }

    #[test]
    fn purge_expired_removes_expired_entries_at_store_scope_and_is_idempotent() {
        let mut store = store_at(1_000);
        store
            .put_with_options("short", b"1", WriteOptions::new().with_ttl_ms(100))
            .unwrap();
        store
            .put_with_options("medium", b"2", WriteOptions::new().with_ttl_ms(300))
            .unwrap();
        store.put("permanent", b"3").unwrap();

        assert_eq!(store.purge_expired(), 0);

        store.clock().advance_ms(150);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 2);

        store.clock().advance_ms(200);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 1);
        assert!(store.get("permanent").unwrap().is_some());
    }

    #[test]
    fn purge_expired_inside_transaction_does_not_expose_shadowed_outer_entry() {
        let mut store = store_at(1_000);
        store.put("shadowed", b"outer_live").unwrap();
        store
            .put_with_options("outer_expiring", b"outer_tmp", WriteOptions::new().with_ttl_ms(100))
            .unwrap();

        store.begin_transaction();
        store
            .put_with_options("shadowed", b"inner_tmp", WriteOptions::new().with_ttl_ms(50))
            .unwrap();
        store
            .put_with_options("tx_only", b"inner_only", WriteOptions::new().with_ttl_ms(50))
            .unwrap();

        store.clock().advance_ms(200);

        let removed_in_tx = store.purge_expired();
        assert_eq!(removed_in_tx, 2);
        assert_eq!(store.purge_expired(), 0);

        // Purging the expired inner override must keep the outer entry shadowed.
        assert!(store.get("shadowed").unwrap().is_none());
        assert!(store.get("tx_only").unwrap().is_none());
        assert!(store.get("outer_expiring").unwrap().is_none());

        store.commit_transaction().unwrap();
        assert!(store.get("shadowed").unwrap().is_none());
        assert!(store.get("tx_only").unwrap().is_none());

        // The outer expired entry was not purged while inside the transaction.
        let removed_at_store = store.purge_expired();
        assert_eq!(removed_at_store, 1);
        assert_eq!(store.purge_expired(), 0);
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn only_if_absent_succeeds_on_absent_and_expired_and_fails_on_live() {
        let mut store = store_at(1_000);
        let create_opts = WriteOptions::new().only_if_absent().with_ttl_ms(100);

        let created = store.put_with_options("lock", b"owner_a", create_opts).unwrap();
        assert_eq!(created.version, 1);

        let conflict = store.put_with_options("lock", b"owner_b", WriteOptions::new().only_if_absent());
        assert_eq!(
            conflict,
            Err(KvError::KeyAlreadyExists {
                key: "lock".to_string(),
            })
        );

        let unchanged = store.get("lock").unwrap().expect("live key should remain unchanged");
        assert_eq!(unchanged.value, b"owner_a");
        assert_eq!(unchanged.version, 1);

        store.clock().advance_ms(100);
        let reacquired = store
            .put_with_options("lock", b"owner_b", WriteOptions::new().only_if_absent())
            .unwrap();
        assert_eq!(reacquired.version, 1);
        assert_eq!(store.get("lock").unwrap().unwrap().value, b"owner_b");
    }

    #[test]
    fn only_if_present_succeeds_on_live_and_fails_on_absent_and_expired() {
        let mut store = store_at(1_000);

        let missing = store.put_with_options("profile", b"v1", WriteOptions::new().only_if_present());
        assert_eq!(
            missing,
            Err(KvError::KeyNotFound {
                key: "profile".to_string(),
            })
        );
        assert!(store.is_empty());

        store
            .put_with_options("profile", b"v1", WriteOptions::new().with_ttl_ms(100))
            .unwrap();

        let updated = store
            .put_with_options(
                "profile",
                b"v2",
                WriteOptions::new().only_if_present().with_ttl_ms(100),
            )
            .unwrap();
        assert_eq!(updated.version, 2);

        store.clock().advance_ms(100);
        let expired_update =
            store.put_with_options("profile", b"v3", WriteOptions::new().only_if_present());
        assert_eq!(
            expired_update,
            Err(KvError::KeyNotFound {
                key: "profile".to_string(),
            })
        );
        assert!(store.get("profile").unwrap().is_none());
    }

    #[test]
    fn expected_version_checks_live_absent_and_expired_keys() {
        let mut store = store_at(1_000);

        let absent_err = store.put_with_options(
            "counter",
            b"1",
            WriteOptions::new().with_expected_version(1),
        );
        assert_eq!(
            absent_err,
            Err(KvError::VersionMismatch {
                key: "counter".to_string(),
                expected: 1,
                actual: None,
            })
        );

        store
            .put_with_options("counter", b"1", WriteOptions::new().with_ttl_ms(200))
            .unwrap();

        let mismatch_err = store.put_with_options(
            "counter",
            b"bad",
            WriteOptions::new().with_expected_version(2),
        );
        assert_eq!(
            mismatch_err,
            Err(KvError::VersionMismatch {
                key: "counter".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("counter").unwrap().unwrap().value, b"1");

        let matched = store
            .put_with_options(
                "counter",
                b"2",
                WriteOptions::new().with_expected_version(1).with_ttl_ms(50),
            )
            .unwrap();
        assert_eq!(matched.version, 2);

        store.clock().advance_ms(50);
        let expired_err = store.put_with_options(
            "counter",
            b"3",
            WriteOptions::new().with_expected_version(2),
        );
        assert_eq!(
            expired_err,
            Err(KvError::VersionMismatch {
                key: "counter".to_string(),
                expected: 2,
                actual: None,
            })
        );
    }

    #[test]
    fn combined_preconditions_follow_precedence_order() {
        let mut store = store_at(1_000);
        store.put("live_key", b"initial").unwrap();

        // 1. EmptyKey takes precedence over all other preconditions.
        let empty_err = store.put_with_options(
            "",
            b"x",
            WriteOptions::new()
                .only_if_absent()
                .only_if_present()
                .with_expected_version(99),
        );
        assert_eq!(empty_err, Err(KvError::EmptyKey));

        // 2. KeyAlreadyExists takes precedence over VersionMismatch on a live key.
        let exists_err = store.put_with_options(
            "live_key",
            b"x",
            WriteOptions::new().only_if_absent().with_expected_version(99),
        );
        assert_eq!(
            exists_err,
            Err(KvError::KeyAlreadyExists {
                key: "live_key".to_string(),
            })
        );

        // 3. KeyNotFound takes precedence over VersionMismatch on an absent key.
        let not_found_err = store.put_with_options(
            "absent_key",
            b"x",
            WriteOptions::new().only_if_present().with_expected_version(99),
        );
        assert_eq!(
            not_found_err,
            Err(KvError::KeyNotFound {
                key: "absent_key".to_string(),
            })
        );

        // 4. VersionMismatch fires when presence preconditions are satisfied.
        let version_err = store.put_with_options(
            "live_key",
            b"x",
            WriteOptions::new().only_if_present().with_expected_version(99),
        );
        assert_eq!(
            version_err,
            Err(KvError::VersionMismatch {
                key: "live_key".to_string(),
                expected: 99,
                actual: Some(1),
            })
        );

        // State must remain completely unchanged after all failed conditional writes.
        let entry = store.get("live_key").unwrap().expect("live_key should still exist");
        assert_eq!(entry.value, b"initial");
        assert_eq!(entry.version, 1);

        // Combined only_if_present + matching expected_version + TTL succeeds.
        let updated = store
            .put_with_options(
                "live_key",
                b"updated",
                WriteOptions::new()
                    .only_if_present()
                    .with_expected_version(1)
                    .with_ttl_ms(250),
            )
            .unwrap();
        assert_eq!(updated.version, 2);
        assert_eq!(updated.expires_at_ms, Some(1_250));
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn delete_if_version_handles_match_mismatch_absent_and_expired() {
        let mut store = store_at(1_000);

        let absent_err = store.delete_if_version("missing", 1);
        assert_eq!(
            absent_err,
            Err(KvError::VersionMismatch {
                key: "missing".to_string(),
                expected: 1,
                actual: None,
            })
        );

        store.put("doc", b"draft").unwrap();

        let mismatch_err = store.delete_if_version("doc", 2);
        assert_eq!(
            mismatch_err,
            Err(KvError::VersionMismatch {
                key: "doc".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert!(store.get("doc").unwrap().is_some());

        let deleted = store.delete_if_version("doc", 1).unwrap();
        assert!(deleted);
        assert!(store.get("doc").unwrap().is_none());

        store
            .put_with_options("temp_doc", b"ephemeral", WriteOptions::new().with_ttl_ms(100))
            .unwrap();
        store.clock().advance_ms(100);

        let expired_err = store.delete_if_version("temp_doc", 1);
        assert_eq!(
            expired_err,
            Err(KvError::VersionMismatch {
                key: "temp_doc".to_string(),
                expected: 1,
                actual: None,
            })
        );
    }
}

mod prefix_scans {
    use super::*;

    #[test]
    fn scans_empty_and_specific_prefixes_in_lexicographical_order() {
        let mut store = store_at(1_000);
        store.put("user:20", b"twenty").unwrap();
        store.put("user:10", b"ten").unwrap();
        store.put("user:2", b"two").unwrap();
        store.put("order:1", b"first_order").unwrap();
        store.put("user", b"root").unwrap();

        let all_entries = store.scan_prefix("", None);
        assert_eq!(
            entry_keys(&all_entries),
            vec!["order:1", "user", "user:10", "user:2", "user:20"]
        );

        let user_entries = store.scan_prefix("user:", None);
        assert_eq!(
            entry_keys(&user_entries),
            vec!["user:10", "user:2", "user:20"]
        );

        let missing_prefix = store.scan_prefix("invoice:", None);
        assert!(missing_prefix.is_empty());
    }

    #[test]
    fn respects_zero_and_finite_limits() {
        let mut store = store_at(1_000);
        store.put("k:3", b"3").unwrap();
        store.put("k:1", b"1").unwrap();
        store.put("k:2", b"2").unwrap();

        let zero_limit = store.scan_prefix("k:", Some(0));
        assert!(zero_limit.is_empty());

        let two_limit = store.scan_prefix("k:", Some(2));
        assert_eq!(entry_keys(&two_limit), vec!["k:1", "k:2"]);

        let large_limit = store.scan_prefix("k:", Some(10));
        assert_eq!(entry_keys(&large_limit), vec!["k:1", "k:2", "k:3"]);
    }

    #[test]
    fn excludes_expired_and_reflects_uncommitted_transactions_without_duplicates() {
        let mut store = store_at(1_000);
        store.put("item:a", b"old_a").unwrap();
        store.put("item:b", b"old_b").unwrap();
        store
            .put_with_options("item:c", b"expiring_c", WriteOptions::new().with_ttl_ms(100))
            .unwrap();
        store.put("item:d", b"old_d").unwrap();

        store.clock().advance_ms(100);

        store.begin_transaction();
        store.put("item:a", b"new_a").unwrap();
        store.delete("item:b").unwrap();
        store.put("item:ab", b"inserted_ab").unwrap();

        let scanned = store.scan_prefix("item:", None);
        assert_eq!(entry_keys(&scanned), vec!["item:a", "item:ab", "item:d"]);
        assert_eq!(scanned[0].value, b"new_a");
        assert_eq!(scanned[0].version, 2);
        assert_eq!(store.len(), 3);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_without_active_transaction_return_error() {
        let mut store = store_at(1_000);
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.commit_transaction(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.rollback_transaction(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn single_transaction_read_your_writes_delete_shadowing_and_rollback() {
        let mut store = store_at(1_000);
        store.put("alpha", b"base_a").unwrap();
        store.put("beta", b"base_b").unwrap();

        store.begin_transaction();
        assert_eq!(store.transaction_depth(), 1);

        let updated_meta = store.put("alpha", b"tx_a").unwrap();
        assert_eq!(updated_meta.version, 2);
        assert!(store.delete("beta").unwrap());
        assert!(!store.delete("beta").unwrap());
        store.put("gamma", b"tx_c").unwrap();

        assert_eq!(store.get("alpha").unwrap().unwrap().value, b"tx_a");
        assert!(store.get("beta").unwrap().is_none());
        assert_eq!(store.get("gamma").unwrap().unwrap().value, b"tx_c");
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        store.rollback_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("alpha").unwrap().unwrap().value, b"base_a");
        assert_eq!(store.get("alpha").unwrap().unwrap().version, 1);
        assert_eq!(store.get("beta").unwrap().unwrap().value, b"base_b");
        assert!(store.get("gamma").unwrap().is_none());
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn nested_inner_commit_then_outer_rollback_discards_all_changes() {
        let mut store = store_at(1_000);
        store.put("shared", b"committed").unwrap();

        store.begin_transaction();
        store.put("outer_only", b"v1").unwrap();

        store.begin_transaction();
        assert_eq!(store.transaction_depth(), 2);
        store.put("shared", b"inner_override").unwrap();
        store.put("inner_only", b"v1").unwrap();

        store.commit_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("shared").unwrap().unwrap().value, b"inner_override");
        assert_eq!(store.get("inner_only").unwrap().unwrap().value, b"v1");
        assert_eq!(store.len(), 3);

        store.rollback_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("shared").unwrap().unwrap().value, b"committed");
        assert!(store.get("outer_only").unwrap().is_none());
        assert!(store.get("inner_only").unwrap().is_none());
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn nested_inner_rollback_then_outer_commit_persists_only_outer() {
        let mut store = store_at(1_000);
        store.put("base_key", b"original").unwrap();

        store.begin_transaction();
        store.put("outer_key", b"keep").unwrap();
        assert!(store.delete("base_key").unwrap());

        store.begin_transaction();
        assert_eq!(store.transaction_depth(), 2);
        store.put("inner_key", b"discard").unwrap();
        store.put("base_key", b"revived_in_inner").unwrap();
        assert_eq!(store.len(), 3);

        store.rollback_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert!(store.get("inner_key").unwrap().is_none());
        assert!(store.get("base_key").unwrap().is_none());
        assert_eq!(store.get("outer_key").unwrap().unwrap().value, b"keep");
        assert_eq!(store.len(), 1);

        store.commit_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("outer_key").unwrap().unwrap().value, b"keep");
        assert!(store.get("base_key").unwrap().is_none());
        assert!(store.get("inner_key").unwrap().is_none());
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn three_level_nested_transactions_full_commit_and_deep_nesting() {
        let mut store = store_at(1_000);

        store.begin_transaction();
        store.put("level_a", b"from_1").unwrap();

        store.begin_transaction();
        store.put("level_a", b"from_2").unwrap();
        store.put("level_b", b"from_2").unwrap();

        store.begin_transaction();
        assert_eq!(store.transaction_depth(), 3);
        assert!(store.delete("level_b").unwrap());
        store.put("level_c", b"from_3").unwrap();

        store.commit_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 2);
        assert!(store.get("level_b").unwrap().is_none());
        assert_eq!(store.get("level_c").unwrap().unwrap().value, b"from_3");

        store.commit_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 1);

        store.commit_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 0);

        let final_a = store.get("level_a").unwrap().expect("level_a should exist");
        assert_eq!(final_a.value, b"from_2");
        assert_eq!(final_a.version, 2);
        assert!(store.get("level_b").unwrap().is_none());
        assert_eq!(store.get("level_c").unwrap().unwrap().value, b"from_3");

        // Verify deeper nesting beyond 3 levels.
        let deep_levels = 10;
        for level in 0..deep_levels {
            store.begin_transaction();
            assert_eq!(store.transaction_depth(), level + 1);
        }
        store.put("deep_key", b"bottom").unwrap();
        for remaining in (0..deep_levels).rev() {
            store.commit_transaction().unwrap();
            assert_eq!(store.transaction_depth(), remaining);
        }
        assert_eq!(store.get("deep_key").unwrap().unwrap().value, b"bottom");
    }
}

mod clock_and_errors {
    use super::*;

    #[test]
    fn system_clock_and_default_store_sanity() {
        let clock = SystemClock::default();
        assert!(clock.now_ms() > 0);

        let mut store = KvStore::new();
        assert!(store.clock().now_ms() > 0);

        let meta = store.put("health", b"ok").unwrap();
        assert_eq!(meta.version, 1);
        assert_eq!(store.get("health").unwrap().unwrap().value, b"ok");
    }

    #[test]
    fn error_display_messages_are_human_readable_and_include_context() {
        let empty_key = KvError::EmptyKey;
        let no_tx = KvError::NoActiveTransaction;
        let already_exists = KvError::KeyAlreadyExists {
            key: "dup_key".to_string(),
        };
        let not_found = KvError::KeyNotFound {
            key: "missing_key".to_string(),
        };
        let mismatch_some = KvError::VersionMismatch {
            key: "ver_key".to_string(),
            expected: 3,
            actual: Some(1),
        };
        let mismatch_none = KvError::VersionMismatch {
            key: "gone_key".to_string(),
            expected: 2,
            actual: None,
        };

        let all_errors: [&dyn Error; 6] = [
            &empty_key,
            &no_tx,
            &already_exists,
            &not_found,
            &mismatch_some,
            &mismatch_none,
        ];
        for err in all_errors {
            assert!(!err.to_string().trim().is_empty());
        }

        assert!(already_exists.to_string().contains("dup_key"));
        assert!(not_found.to_string().contains("missing_key"));

        let mismatch_some_msg = mismatch_some.to_string();
        assert!(mismatch_some_msg.contains("ver_key"));
        assert!(mismatch_some_msg.contains('3'));
        assert!(mismatch_some_msg.contains('1'));

        let mismatch_none_msg = mismatch_none.to_string();
        assert!(mismatch_none_msg.contains("gone_key"));
        assert!(mismatch_none_msg.contains('2'));
    }
}
