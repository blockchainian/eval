use p2_kv_store::{
    Clock, Entry, EntryMetadata, KvError, KvStore, ManualClock, SystemClock, WriteOptions,
};

const START_MS: u64 = 1_000;

fn new_manual_store() -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(START_MS))
}

fn ttl_options(ttl_ms: u64) -> WriteOptions {
    WriteOptions {
        ttl_ms: Some(ttl_ms),
        ..WriteOptions::default()
    }
}

/// Writes a key whose TTL has already elapsed when this returns.
fn put_expired_entry(kv_store: &mut KvStore<ManualClock>, key: &str) {
    kv_store
        .put_with(key, "expired", ttl_options(0))
        .expect("an unconditional write should succeed");
}

fn read_live_bytes(kv_store: &KvStore<ManualClock>, key: &str) -> Option<Vec<u8>> {
    let live_entry = kv_store.get(key).expect("the key should be valid");
    live_entry.map(|entry| entry.value)
}

fn scan_keys(kv_store: &KvStore<ManualClock>, prefix: &str, limit: Option<usize>) -> Vec<String> {
    let scanned_entries = kv_store.scan_prefix(prefix, limit);
    scanned_entries.into_iter().map(|entry| entry.key).collect()
}

mod reads_and_writes {
    use super::*;

    #[test]
    fn returns_full_entry_with_arbitrary_bytes_after_write() {
        let mut kv_store = new_manual_store();
        let binary_payload = vec![0, 159, 255];

        let written_metadata = kv_store.put("blob", binary_payload.clone()).unwrap();
        let stored_entry = kv_store.get("blob").unwrap();

        let expected_metadata = EntryMetadata {
            version: 1,
            expires_at_ms: None,
        };
        let expected_entry = Entry {
            key: "blob".to_string(),
            value: binary_payload,
            metadata: expected_metadata,
        };
        assert_eq!(written_metadata, expected_metadata);
        assert_eq!(stored_entry, Some(expected_entry));
    }

    #[test]
    fn returns_none_for_missing_key() {
        let kv_store = new_manual_store();

        let missing_entry = kv_store.get("missing");

        assert_eq!(missing_entry, Ok(None));
    }

    #[test]
    fn overwrite_increments_only_the_written_key_version() {
        let mut kv_store = new_manual_store();
        kv_store.put("counter", "first").unwrap();
        kv_store.put("other", "untouched").unwrap();

        let overwritten_metadata = kv_store.put("counter", "second").unwrap();

        let other_entry = kv_store.get("other").unwrap().unwrap();
        assert_eq!(overwritten_metadata.version, 2);
        assert_eq!(
            read_live_bytes(&kv_store, "counter"),
            Some(b"second".to_vec())
        );
        assert_eq!(other_entry.metadata.version, 1);
    }

    #[test]
    fn delete_reports_whether_a_live_key_was_removed() {
        let mut kv_store = new_manual_store();
        kv_store.put("session", "active").unwrap();

        let first_delete_result = kv_store.delete("session");
        let second_delete_result = kv_store.delete("session");

        assert_eq!(first_delete_result, Ok(true));
        assert_eq!(second_delete_result, Ok(false));
        assert_eq!(kv_store.get("session"), Ok(None));
    }

    #[test]
    fn recreating_a_deleted_key_restarts_at_version_one() {
        let mut kv_store = new_manual_store();
        kv_store.put("session", "first").unwrap();
        kv_store.put("session", "second").unwrap();
        kv_store.delete("session").unwrap();

        let recreated_metadata = kv_store.put("session", "third").unwrap();

        assert_eq!(recreated_metadata.version, 1);
    }

    #[test]
    fn live_count_and_emptiness_follow_writes_and_deletes() {
        let mut kv_store = new_manual_store();
        assert_eq!(kv_store.len(), 0);
        assert!(kv_store.is_empty());

        kv_store.put("a", "1").unwrap();
        kv_store.put("a", "2").unwrap();
        kv_store.put("b", "1").unwrap();

        assert_eq!(kv_store.len(), 2);
        assert!(!kv_store.is_empty());

        kv_store.delete("a").unwrap();
        kv_store.delete("b").unwrap();

        assert_eq!(kv_store.len(), 0);
        assert!(kv_store.is_empty());
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn rejects_empty_key_on_every_keyed_operation() {
        let mut kv_store = new_manual_store();

        let read_result = kv_store.get("");
        let write_result = kv_store.put("", "ignored");
        let delete_result = kv_store.delete("");
        let conditional_delete_result = kv_store.delete_if_version("", 1);

        assert_eq!(read_result, Err(KvError::EmptyKey));
        assert_eq!(write_result, Err(KvError::EmptyKey));
        assert_eq!(delete_result, Err(KvError::EmptyKey));
        assert_eq!(conditional_delete_result, Err(KvError::EmptyKey));
        assert!(kv_store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn entry_is_live_until_the_exact_expiry_timestamp() {
        let mut kv_store = new_manual_store();

        let written_metadata = kv_store
            .put_with("token", "secret", ttl_options(100))
            .unwrap();
        kv_store.clock().advance_ms(99);
        let entry_before_expiry = kv_store.get("token").unwrap();
        kv_store.clock().advance_ms(1);
        let entry_at_expiry = kv_store.get("token").unwrap();

        assert_eq!(written_metadata.expires_at_ms, Some(START_MS + 100));
        assert_eq!(
            entry_before_expiry.map(|entry| entry.metadata),
            Some(written_metadata)
        );
        assert_eq!(entry_at_expiry, None);
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut kv_store = new_manual_store();

        let written_metadata = kv_store
            .put_with("token", "secret", ttl_options(0))
            .unwrap();

        assert_eq!(written_metadata.expires_at_ms, Some(START_MS));
        assert_eq!(kv_store.get("token"), Ok(None));
    }

    #[test]
    fn ttl_saturates_at_the_maximum_timestamp() {
        let mut kv_store = new_manual_store();

        let written_metadata = kv_store
            .put_with("token", "secret", ttl_options(u64::MAX))
            .unwrap();

        assert_eq!(written_metadata.expires_at_ms, Some(u64::MAX));
        assert!(kv_store.get("token").unwrap().is_some());
    }

    #[test]
    fn overwrite_without_ttl_clears_the_expiration() {
        let mut kv_store = new_manual_store();
        kv_store
            .put_with("token", "temporary", ttl_options(100))
            .unwrap();

        let overwritten_metadata = kv_store.put("token", "permanent").unwrap();
        kv_store.clock().advance_ms(100);

        assert_eq!(overwritten_metadata.expires_at_ms, None);
        assert_eq!(
            read_live_bytes(&kv_store, "token"),
            Some(b"permanent".to_vec())
        );
    }

    #[test]
    fn recreating_an_expired_key_restarts_at_version_one() {
        let mut kv_store = new_manual_store();
        kv_store.put("token", "first").unwrap();
        kv_store
            .put_with("token", "second", ttl_options(100))
            .unwrap();
        kv_store.clock().advance_ms(100);

        let recreated_metadata = kv_store.put("token", "third").unwrap();

        assert_eq!(recreated_metadata.version, 1);
    }

    #[test]
    fn expired_entries_are_excluded_from_live_count_and_deletes() {
        let mut kv_store = new_manual_store();
        put_expired_entry(&mut kv_store, "token");

        let delete_result = kv_store.delete("token");

        assert_eq!(delete_result, Ok(false));
        assert_eq!(kv_store.len(), 0);
        assert!(kv_store.is_empty());
    }

    #[test]
    fn cleanup_removes_and_counts_only_expired_entries() {
        let mut kv_store = new_manual_store();
        kv_store.put("permanent", "live").unwrap();
        kv_store
            .put_with("later", "live", ttl_options(200))
            .unwrap();
        kv_store.put_with("soon_a", "old", ttl_options(50)).unwrap();
        kv_store
            .put_with("soon_b", "old", ttl_options(100))
            .unwrap();
        kv_store.clock().advance_ms(100);

        let removed_count = kv_store.remove_expired();
        let repeated_removed_count = kv_store.remove_expired();

        assert_eq!(removed_count, 2);
        assert_eq!(repeated_removed_count, 0);
        assert_eq!(scan_keys(&kv_store, "", None), ["later", "permanent"]);
    }

    #[test]
    fn cleanup_in_transaction_does_not_expose_shadowed_outer_entry() {
        let mut kv_store = new_manual_store();
        kv_store.put("token", "outer").unwrap();
        kv_store.begin_transaction();
        put_expired_entry(&mut kv_store, "token");

        let removed_count = kv_store.remove_expired();
        let entry_after_cleanup = kv_store.get("token").unwrap();
        kv_store.commit_transaction().unwrap();
        let entry_after_commit = kv_store.get("token").unwrap();

        assert_eq!(removed_count, 1);
        assert_eq!(entry_after_cleanup, None);
        assert_eq!(entry_after_commit, None);
    }

    #[test]
    fn cleanup_in_transaction_ignores_expired_entries_of_outer_scopes() {
        let mut kv_store = new_manual_store();
        put_expired_entry(&mut kv_store, "store_key");
        kv_store.begin_transaction();
        put_expired_entry(&mut kv_store, "parent_key");
        kv_store.begin_transaction();
        put_expired_entry(&mut kv_store, "child_key");

        let child_removed_count = kv_store.remove_expired();
        kv_store.rollback_transaction().unwrap();
        let parent_removed_count = kv_store.remove_expired();
        kv_store.rollback_transaction().unwrap();
        let store_removed_count = kv_store.remove_expired();

        assert_eq!(child_removed_count, 1);
        assert_eq!(parent_removed_count, 1);
        assert_eq!(store_removed_count, 1);
    }

    #[test]
    fn cleanup_counts_expired_entries_merged_from_committed_child() {
        let mut kv_store = new_manual_store();
        kv_store.begin_transaction();
        kv_store.begin_transaction();
        put_expired_entry(&mut kv_store, "child_key");
        kv_store.commit_transaction().unwrap();

        let removed_count = kv_store.remove_expired();

        assert_eq!(removed_count, 1);
    }

    #[test]
    fn rollback_undoes_transaction_cleanup() {
        let mut kv_store = new_manual_store();
        kv_store.begin_transaction();
        kv_store
            .put_with("token", "secret", ttl_options(100))
            .unwrap();
        kv_store.begin_transaction();
        kv_store
            .put_with("token", "updated", ttl_options(50))
            .unwrap();
        kv_store.clock().advance_ms(50);

        let removed_count = kv_store.remove_expired();
        kv_store.rollback_transaction().unwrap();

        assert_eq!(removed_count, 1);
        assert_eq!(
            read_live_bytes(&kv_store, "token"),
            Some(b"secret".to_vec())
        );
    }
}

mod conditional_writes {
    use super::*;

    const ONLY_IF_ABSENT: WriteOptions = WriteOptions {
        ttl_ms: None,
        only_if_absent: true,
        only_if_present: false,
        expected_version: None,
    };
    const ONLY_IF_PRESENT: WriteOptions = WriteOptions {
        ttl_ms: None,
        only_if_absent: false,
        only_if_present: true,
        expected_version: None,
    };
    const EXPECTED_VERSION_ONE: WriteOptions = WriteOptions {
        ttl_ms: None,
        only_if_absent: false,
        only_if_present: false,
        expected_version: Some(1),
    };

    #[test]
    fn only_if_absent_creates_absent_and_expired_keys() {
        let mut kv_store = new_manual_store();
        put_expired_entry(&mut kv_store, "expired");

        for key in ["absent", "expired"] {
            let created_metadata = kv_store.put_with(key, "created", ONLY_IF_ABSENT).unwrap();

            assert_eq!(created_metadata.version, 1, "key: {key}");
        }
    }

    #[test]
    fn present_key_preconditions_accept_a_matching_live_key() {
        let matching_options = [
            ONLY_IF_PRESENT,
            EXPECTED_VERSION_ONE,
            WriteOptions {
                only_if_present: true,
                ..EXPECTED_VERSION_ONE
            },
        ];

        for write_options in matching_options {
            let mut kv_store = new_manual_store();
            kv_store.put("profile", "old").unwrap();

            let updated_metadata = kv_store.put_with("profile", "new", write_options).unwrap();

            assert_eq!(updated_metadata.version, 2, "options: {write_options:?}");
        }
    }

    #[test]
    fn present_key_preconditions_reject_absent_and_expired_keys() {
        let mut kv_store = new_manual_store();
        put_expired_entry(&mut kv_store, "expired");

        for key in ["absent", "expired"] {
            let only_if_present_result = kv_store.put_with(key, "new", ONLY_IF_PRESENT);
            let expected_version_result = kv_store.put_with(key, "new", EXPECTED_VERSION_ONE);

            let key_not_found_error = KvError::KeyNotFound {
                key: key.to_string(),
            };
            let version_mismatch_error = KvError::VersionMismatch {
                key: key.to_string(),
                expected_version: 1,
                actual_version: None,
            };
            assert_eq!(only_if_present_result, Err(key_not_found_error));
            assert_eq!(expected_version_result, Err(version_mismatch_error));
            assert_eq!(kv_store.get(key), Ok(None));
        }
    }

    #[test]
    fn failed_preconditions_leave_the_live_entry_unchanged() {
        let mut kv_store = new_manual_store();
        kv_store
            .put_with("profile", "original", ttl_options(500))
            .unwrap();
        let entry_before_failures = kv_store.get("profile").unwrap();
        let stale_version_options = WriteOptions {
            ttl_ms: Some(1),
            expected_version: Some(9),
            ..WriteOptions::default()
        };

        let only_if_absent_result = kv_store.put_with("profile", "new", ONLY_IF_ABSENT);
        let stale_version_result = kv_store.put_with("profile", "new", stale_version_options);

        let key_exists_error = KvError::KeyAlreadyExists {
            key: "profile".to_string(),
        };
        let version_mismatch_error = KvError::VersionMismatch {
            key: "profile".to_string(),
            expected_version: 9,
            actual_version: Some(1),
        };
        assert_eq!(only_if_absent_result, Err(key_exists_error));
        assert_eq!(stale_version_result, Err(version_mismatch_error));
        assert_eq!(kv_store.get("profile"), Ok(entry_before_failures));
    }

    #[test]
    fn successful_conditional_write_applies_the_ttl() {
        let mut kv_store = new_manual_store();
        kv_store.put("profile", "old").unwrap();
        let conditional_ttl_options = WriteOptions {
            ttl_ms: Some(100),
            ..EXPECTED_VERSION_ONE
        };

        let updated_metadata = kv_store
            .put_with("profile", "new", conditional_ttl_options)
            .unwrap();

        let expected_metadata = EntryMetadata {
            version: 2,
            expires_at_ms: Some(START_MS + 100),
        };
        assert_eq!(updated_metadata, expected_metadata);
    }

    #[test]
    fn combined_preconditions_report_the_highest_precedence_error() {
        let mut kv_store = new_manual_store();
        kv_store.put("live", "original").unwrap();
        let all_preconditions = WriteOptions {
            ttl_ms: None,
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(9),
        };
        let absent_and_version_preconditions = WriteOptions {
            only_if_present: false,
            ..all_preconditions
        };

        let empty_key_result = kv_store.put_with("", "new", all_preconditions);
        let live_key_result = kv_store.put_with("live", "new", all_preconditions);
        let absent_key_result = kv_store.put_with("absent", "new", all_preconditions);
        let absent_version_result =
            kv_store.put_with("absent", "new", absent_and_version_preconditions);

        let key_exists_error = KvError::KeyAlreadyExists {
            key: "live".to_string(),
        };
        let key_not_found_error = KvError::KeyNotFound {
            key: "absent".to_string(),
        };
        let version_mismatch_error = KvError::VersionMismatch {
            key: "absent".to_string(),
            expected_version: 9,
            actual_version: None,
        };
        assert_eq!(empty_key_result, Err(KvError::EmptyKey));
        assert_eq!(live_key_result, Err(key_exists_error));
        assert_eq!(absent_key_result, Err(key_not_found_error));
        assert_eq!(absent_version_result, Err(version_mismatch_error));
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn matching_version_removes_the_key() {
        let mut kv_store = new_manual_store();
        kv_store.put("document", "draft").unwrap();
        let current_metadata = kv_store.put("document", "final").unwrap();

        let delete_result = kv_store.delete_if_version("document", current_metadata.version);

        assert_eq!(delete_result, Ok(true));
        assert_eq!(kv_store.get("document"), Ok(None));
    }

    #[test]
    fn mismatched_version_keeps_the_key() {
        let mut kv_store = new_manual_store();
        kv_store.put("document", "draft").unwrap();

        let delete_result = kv_store.delete_if_version("document", 2);

        let version_mismatch_error = KvError::VersionMismatch {
            key: "document".to_string(),
            expected_version: 2,
            actual_version: Some(1),
        };
        assert_eq!(delete_result, Err(version_mismatch_error));
        assert_eq!(
            read_live_bytes(&kv_store, "document"),
            Some(b"draft".to_vec())
        );
    }

    #[test]
    fn absent_and_expired_keys_report_no_actual_version() {
        let mut kv_store = new_manual_store();
        put_expired_entry(&mut kv_store, "expired");

        for key in ["absent", "expired"] {
            let delete_result = kv_store.delete_if_version(key, 1);

            let version_mismatch_error = KvError::VersionMismatch {
                key: key.to_string(),
                expected_version: 1,
                actual_version: None,
            };
            assert_eq!(delete_result, Err(version_mismatch_error));
        }
    }
}

mod prefix_scans {
    use super::*;

    #[test]
    fn returns_only_matching_entries_in_lexicographical_order() {
        let mut kv_store = new_manual_store();
        for key in ["user:2", "users", "user:10", "admin:1", "user:1", "user"] {
            kv_store.put(key, "live").unwrap();
        }

        let user_keys = scan_keys(&kv_store, "user:", None);
        let all_keys = scan_keys(&kv_store, "", None);

        assert_eq!(user_keys, ["user:1", "user:10", "user:2"]);
        assert_eq!(
            all_keys,
            ["admin:1", "user", "user:1", "user:10", "user:2", "users"]
        );
    }

    #[test]
    fn limit_caps_the_number_of_live_entries() {
        let mut kv_store = new_manual_store();
        put_expired_entry(&mut kv_store, "a");
        for key in ["b", "c", "d"] {
            kv_store.put(key, "live").unwrap();
        }
        let limit_cases: [(usize, &[&str]); 3] =
            [(0, &[]), (2, &["b", "c"]), (10, &["b", "c", "d"])];

        for (limit, expected_keys) in limit_cases {
            let scanned_keys = scan_keys(&kv_store, "", Some(limit));

            assert_eq!(scanned_keys, expected_keys, "limit: {limit}");
        }
    }

    #[test]
    fn merges_uncommitted_changes_without_duplicates() {
        let mut kv_store = new_manual_store();
        for key in ["k:deleted", "k:expired", "k:kept", "k:updated"] {
            kv_store.put(key, "stored").unwrap();
        }
        kv_store.begin_transaction();
        kv_store.put("k:updated", "parent").unwrap();
        kv_store.put("k:created", "parent").unwrap();
        kv_store.begin_transaction();
        kv_store.put("k:updated", "child").unwrap();
        kv_store.delete("k:deleted").unwrap();
        put_expired_entry(&mut kv_store, "k:expired");

        let scanned_entries = kv_store.scan_prefix("k:", None);
        let limited_keys = scan_keys(&kv_store, "k:", Some(2));

        let scanned_pairs: Vec<(&str, &[u8])> = scanned_entries
            .iter()
            .map(|entry| (entry.key.as_str(), entry.value.as_slice()))
            .collect();
        let expected_pairs: [(&str, &[u8]); 3] = [
            ("k:created", b"parent"),
            ("k:kept", b"stored"),
            ("k:updated", b"child"),
        ];
        assert_eq!(scanned_pairs, expected_pairs);
        assert_eq!(limited_keys, ["k:created", "k:kept"]);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_require_an_active_transaction() {
        let mut kv_store = new_manual_store();

        let commit_result = kv_store.commit_transaction();
        let rollback_result = kv_store.rollback_transaction();

        assert_eq!(commit_result, Err(KvError::NoActiveTransaction));
        assert_eq!(rollback_result, Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn depth_tracks_begin_commit_and_rollback() {
        let mut kv_store = new_manual_store();
        let initial_depth = kv_store.transaction_depth();

        kv_store.begin_transaction();
        kv_store.begin_transaction();
        let nested_depth = kv_store.transaction_depth();
        kv_store.commit_transaction().unwrap();
        let depth_after_commit = kv_store.transaction_depth();
        kv_store.rollback_transaction().unwrap();
        let depth_after_rollback = kv_store.transaction_depth();

        assert_eq!(initial_depth, 0);
        assert_eq!(nested_depth, 2);
        assert_eq!(depth_after_commit, 1);
        assert_eq!(depth_after_rollback, 0);
    }

    #[test]
    fn single_transaction_reads_its_own_writes_and_commits_them() {
        let mut kv_store = new_manual_store();
        kv_store.put("balance", "10").unwrap();
        kv_store.begin_transaction();

        let updated_metadata = kv_store.put("balance", "20").unwrap();
        let uncommitted_bytes = read_live_bytes(&kv_store, "balance");
        kv_store.commit_transaction().unwrap();

        let committed_entry = kv_store.get("balance").unwrap().unwrap();
        assert_eq!(updated_metadata.version, 2);
        assert_eq!(uncommitted_bytes, Some(b"20".to_vec()));
        assert_eq!(committed_entry.value, b"20");
        assert_eq!(committed_entry.metadata, updated_metadata);
    }

    #[test]
    fn single_transaction_rollback_restores_the_store() {
        let mut kv_store = new_manual_store();
        kv_store.put("deleted", "stored").unwrap();
        kv_store.put("updated", "stored").unwrap();
        let entries_before_transaction = kv_store.scan_prefix("", None);
        kv_store.begin_transaction();
        kv_store.delete("deleted").unwrap();
        kv_store.put("updated", "uncommitted").unwrap();
        kv_store.put("created", "uncommitted").unwrap();

        kv_store.rollback_transaction().unwrap();

        assert_eq!(kv_store.scan_prefix("", None), entries_before_transaction);
        assert_eq!(kv_store.len(), 2);
    }

    #[test]
    fn nested_delete_shadows_outer_entries_and_resets_the_version() {
        let mut kv_store = new_manual_store();
        kv_store.put("stored", "outer").unwrap();
        kv_store.begin_transaction();
        kv_store.put("parent", "outer").unwrap();
        kv_store.begin_transaction();

        kv_store.delete("stored").unwrap();
        kv_store.delete("parent").unwrap();
        let entries_after_delete = kv_store.scan_prefix("", None);
        let is_empty_after_delete = kv_store.is_empty();
        let repeated_delete_result = kv_store.delete("stored");
        let recreated_metadata = kv_store.put("stored", "inner").unwrap();

        assert_eq!(entries_after_delete, []);
        assert!(is_empty_after_delete);
        assert_eq!(repeated_delete_result, Ok(false));
        assert_eq!(recreated_metadata.version, 1);
        assert_eq!(kv_store.len(), 1);
    }

    #[test]
    fn inner_commit_is_discarded_by_outer_rollback() {
        let mut kv_store = new_manual_store();
        kv_store.put("order", "stored").unwrap();
        kv_store.begin_transaction();
        kv_store.begin_transaction();
        kv_store.put("order", "inner").unwrap();

        kv_store.commit_transaction().unwrap();
        let bytes_after_inner_commit = read_live_bytes(&kv_store, "order");
        kv_store.rollback_transaction().unwrap();
        let bytes_after_outer_rollback = read_live_bytes(&kv_store, "order");

        assert_eq!(bytes_after_inner_commit, Some(b"inner".to_vec()));
        assert_eq!(bytes_after_outer_rollback, Some(b"stored".to_vec()));
    }

    #[test]
    fn inner_rollback_preserves_outer_changes_for_commit() {
        let mut kv_store = new_manual_store();
        kv_store.begin_transaction();
        kv_store.put("order", "outer").unwrap();
        kv_store.begin_transaction();
        kv_store.delete("order").unwrap();
        kv_store.put("inner_only", "inner").unwrap();

        kv_store.rollback_transaction().unwrap();
        kv_store.commit_transaction().unwrap();

        assert_eq!(read_live_bytes(&kv_store, "order"), Some(b"outer".to_vec()));
        assert_eq!(kv_store.get("inner_only"), Ok(None));
    }

    #[test]
    fn three_level_commit_applies_writes_and_deletes_to_the_store() {
        let mut kv_store = new_manual_store();
        kv_store.put("removed", "stored").unwrap();
        kv_store.put("shared", "stored").unwrap();
        kv_store.begin_transaction();
        kv_store.put("shared", "level_1").unwrap();
        kv_store.begin_transaction();
        kv_store.put("shared", "level_2").unwrap();
        kv_store.begin_transaction();
        kv_store.put("shared", "level_3").unwrap();
        kv_store.delete("removed").unwrap();

        kv_store.commit_transaction().unwrap();
        kv_store.commit_transaction().unwrap();
        kv_store.commit_transaction().unwrap();

        let shared_entry = kv_store.get("shared").unwrap().unwrap();
        assert_eq!(kv_store.transaction_depth(), 0);
        assert_eq!(shared_entry.value, b"level_3");
        assert_eq!(shared_entry.metadata.version, 4);
        assert_eq!(kv_store.get("removed"), Ok(None));
        assert_eq!(kv_store.len(), 1);
    }

    #[test]
    fn three_level_rollbacks_restore_each_enclosing_view() {
        let mut kv_store = new_manual_store();
        kv_store.put("shared", "stored").unwrap();
        kv_store.begin_transaction();
        kv_store.put("shared", "level_1").unwrap();
        kv_store.begin_transaction();
        kv_store.delete("shared").unwrap();
        kv_store.begin_transaction();
        kv_store.put("shared", "level_3").unwrap();

        kv_store.rollback_transaction().unwrap();
        let level_two_bytes = read_live_bytes(&kv_store, "shared");
        kv_store.rollback_transaction().unwrap();
        let level_one_bytes = read_live_bytes(&kv_store, "shared");
        kv_store.rollback_transaction().unwrap();
        let store_bytes = read_live_bytes(&kv_store, "shared");

        assert_eq!(level_two_bytes, None);
        assert_eq!(level_one_bytes, Some(b"level_1".to_vec()));
        assert_eq!(store_bytes, Some(b"stored".to_vec()));
    }

    #[test]
    fn very_deep_nesting_rolls_back_to_the_store() {
        const NESTING_DEPTH: usize = 10_000;
        let mut kv_store = new_manual_store();
        kv_store.put("shared", "stored").unwrap();
        for _ in 0..NESTING_DEPTH {
            kv_store.begin_transaction();
            kv_store.put("shared", "nested").unwrap();
        }
        let deepest_depth = kv_store.transaction_depth();

        for _ in 0..NESTING_DEPTH {
            kv_store.rollback_transaction().unwrap();
        }

        let restored_entry = kv_store.get("shared").unwrap().unwrap();
        assert_eq!(deepest_depth, NESTING_DEPTH);
        assert_eq!(kv_store.transaction_depth(), 0);
        assert_eq!(restored_entry.value, b"stored");
        assert_eq!(restored_entry.metadata.version, 1);
    }
}

mod clock {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn unix_epoch_ms() -> u64 {
        let elapsed_since_epoch = SystemTime::now().duration_since(UNIX_EPOCH).unwrap();
        u64::try_from(elapsed_since_epoch.as_millis()).unwrap()
    }

    #[test]
    fn system_clock_reports_unix_epoch_milliseconds() {
        let earliest_ms = unix_epoch_ms();

        let system_now_ms = SystemClock.now_ms();

        let latest_ms = unix_epoch_ms();
        assert!((earliest_ms..=latest_ms).contains(&system_now_ms));
    }

    #[test]
    fn default_store_expires_entries_using_system_time() {
        let mut kv_store = KvStore::new();
        let earliest_ms = unix_epoch_ms();

        let written_metadata = kv_store
            .put_with("token", "secret", ttl_options(60_000))
            .unwrap();

        let latest_ms = unix_epoch_ms();
        let expires_at_ms = written_metadata.expires_at_ms.unwrap();
        assert!((earliest_ms + 60_000..=latest_ms + 60_000).contains(&expires_at_ms));
        assert!(kv_store.get("token").unwrap().is_some());
    }

    #[test]
    fn manual_clock_is_set_and_advanced_with_saturation() {
        let manual_clock = ManualClock::new(5);
        let initial_ms = manual_clock.now_ms();

        manual_clock.advance_ms(10);
        let advanced_ms = manual_clock.now_ms();
        manual_clock.set_ms(u64::MAX - 1);
        let assigned_ms = manual_clock.now_ms();
        manual_clock.advance_ms(10);
        let saturated_ms = manual_clock.now_ms();

        assert_eq!(initial_ms, 5);
        assert_eq!(advanced_ms, 15);
        assert_eq!(assigned_ms, u64::MAX - 1);
        assert_eq!(saturated_ms, u64::MAX);
    }
}

mod errors {
    use super::*;
    use std::error::Error;

    #[test]
    fn messages_include_the_key_and_versions() {
        let error_cases: [(KvError, &[&str]); 4] = [
            (
                KvError::VersionMismatch {
                    key: "invoice".to_string(),
                    expected_version: 41,
                    actual_version: Some(73),
                },
                &["invoice", "41", "73"],
            ),
            (
                KvError::VersionMismatch {
                    key: "invoice".to_string(),
                    expected_version: 41,
                    actual_version: None,
                },
                &["invoice", "41"],
            ),
            (
                KvError::KeyAlreadyExists {
                    key: "invoice".to_string(),
                },
                &["invoice"],
            ),
            (
                KvError::KeyNotFound {
                    key: "invoice".to_string(),
                },
                &["invoice"],
            ),
        ];

        for (kv_error, expected_fragments) in error_cases {
            let error_message = kv_error.to_string();

            for fragment in expected_fragments {
                assert!(
                    error_message.contains(fragment),
                    "{error_message:?} should contain {fragment:?}"
                );
            }
        }
    }

    #[test]
    fn keyless_errors_have_distinct_readable_messages() {
        let empty_key_error: Box<dyn Error> = Box::new(KvError::EmptyKey);
        let no_transaction_error: Box<dyn Error> = Box::new(KvError::NoActiveTransaction);

        let empty_key_message = empty_key_error.to_string();
        let no_transaction_message = no_transaction_error.to_string();

        assert!(empty_key_message.to_lowercase().contains("key"));
        assert!(no_transaction_message
            .to_lowercase()
            .contains("transaction"));
    }
}
