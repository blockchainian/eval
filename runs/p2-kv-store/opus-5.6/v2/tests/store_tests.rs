use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

const START_MS: u64 = 1_000;
const TTL_MS: u64 = 100;

fn new_store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(START_MS))
}

fn set_persistent(store: &mut KvStore<ManualClock>, key: &str, value: &[u8]) -> EntryMeta {
    store
        .set(key, value.to_vec(), SetOptions::default())
        .expect("unconditional set should succeed")
}

fn set_expiring(store: &mut KvStore<ManualClock>, key: &str, value: &[u8]) -> EntryMeta {
    store
        .set(key, value.to_vec(), ttl_options(TTL_MS))
        .expect("unconditional set with a TTL should succeed")
}

fn ttl_options(ttl_ms: u64) -> SetOptions {
    SetOptions {
        ttl_ms: Some(ttl_ms),
        ..SetOptions::default()
    }
}

fn read_entry(store: &KvStore<ManualClock>, key: &str) -> Option<Entry> {
    store.get(key).expect("get should accept a non-empty key")
}

fn read_value(store: &KvStore<ManualClock>, key: &str) -> Option<Vec<u8>> {
    read_entry(store, key).map(|entry| entry.value)
}

fn scan_keys(store: &KvStore<ManualClock>, prefix: &str, limit: Option<usize>) -> Vec<String> {
    store
        .scan_prefix(prefix, limit)
        .into_iter()
        .map(|entry| entry.key)
        .collect()
}

mod basic {
    use super::*;

    #[test]
    fn set_then_get_returns_the_complete_entry() {
        let mut store = new_store();

        let meta = set_persistent(&mut store, "user", b"alice");

        let expected_meta = EntryMeta {
            version: 1,
            expires_at_ms: None,
        };
        let expected_entry = Entry {
            key: "user".to_string(),
            value: b"alice".to_vec(),
            meta: expected_meta.clone(),
        };
        assert_eq!(meta, expected_meta);
        assert_eq!(read_entry(&store, "user"), Some(expected_entry));
    }

    #[test]
    fn get_returns_none_for_an_absent_key() {
        let store = new_store();

        let entry = store.get("missing");

        assert_eq!(entry, Ok(None));
    }

    #[test]
    fn overwrite_replaces_the_value_and_increments_the_version() {
        let mut store = new_store();
        set_persistent(&mut store, "user", b"alice");

        let meta = set_persistent(&mut store, "user", b"bob");

        assert_eq!(meta.version, 2);
        assert_eq!(read_value(&store, "user"), Some(b"bob".to_vec()));
    }

    #[test]
    fn delete_removes_a_live_key() {
        let mut store = new_store();
        set_persistent(&mut store, "user", b"alice");

        let is_deleted = store.delete("user");

        assert_eq!(is_deleted, Ok(true));
        assert_eq!(read_entry(&store, "user"), None);
    }

    #[test]
    fn delete_returns_false_for_an_absent_key() {
        let mut store = new_store();

        let is_deleted = store.delete("missing");

        assert_eq!(is_deleted, Ok(false));
    }

    #[test]
    fn recreating_a_deleted_key_resets_its_version() {
        let mut store = new_store();
        set_persistent(&mut store, "user", b"alice");
        set_persistent(&mut store, "user", b"bob");
        store.delete("user").unwrap();

        let meta = set_persistent(&mut store, "user", b"carol");

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn len_counts_each_live_key_once() {
        let mut store = new_store();
        set_persistent(&mut store, "a", b"1");
        set_persistent(&mut store, "a", b"2");
        set_persistent(&mut store, "b", b"3");
        set_persistent(&mut store, "c", b"4");
        store.delete("c").unwrap();

        let live_key_count = store.len();

        assert_eq!(live_key_count, 2);
    }

    #[test]
    fn is_empty_tracks_whether_live_keys_exist() {
        let mut store = new_store();
        let is_empty_initially = store.is_empty();

        set_persistent(&mut store, "user", b"alice");

        assert!(is_empty_initially);
        assert!(!store.is_empty());
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn get_rejects_an_empty_key() {
        let store = new_store();

        let result = store.get("");

        assert_eq!(result, Err(StoreError::EmptyKey));
    }

    #[test]
    fn set_rejects_an_empty_key_before_checking_conditions() {
        let mut store = new_store();
        let options = SetOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..SetOptions::default()
        };

        let result = store.set("", b"value".to_vec(), options);

        assert_eq!(result, Err(StoreError::EmptyKey));
    }

    #[test]
    fn delete_rejects_an_empty_key() {
        let mut store = new_store();

        let result = store.delete("");

        assert_eq!(result, Err(StoreError::EmptyKey));
    }

    #[test]
    fn delete_if_version_rejects_an_empty_key() {
        let mut store = new_store();

        let result = store.delete_if_version("", 1);

        assert_eq!(result, Err(StoreError::EmptyKey));
    }
}

mod expiration {
    use super::*;

    #[test]
    fn entry_is_visible_until_just_before_its_deadline() {
        let mut store = new_store();
        let meta = set_expiring(&mut store, "session", b"token");

        store.clock().advance(TTL_MS - 1);

        assert_eq!(meta.expires_at_ms, Some(START_MS + TTL_MS));
        assert_eq!(read_value(&store, "session"), Some(b"token".to_vec()));
    }

    #[test]
    fn entry_is_invisible_at_its_exact_deadline() {
        let mut store = new_store();
        set_expiring(&mut store, "session", b"token");

        store.clock().advance(TTL_MS);

        assert_eq!(read_entry(&store, "session"), None);
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = new_store();

        let meta = store
            .set("session", b"token".to_vec(), ttl_options(0))
            .unwrap();

        assert_eq!(meta.expires_at_ms, Some(START_MS));
        assert_eq!(read_entry(&store, "session"), None);
    }

    #[test]
    fn deadline_saturates_at_the_maximum_timestamp() {
        let mut store = new_store();

        let meta = store
            .set("session", b"token".to_vec(), ttl_options(u64::MAX))
            .unwrap();

        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
    }

    #[test]
    fn overwrite_without_ttl_clears_the_previous_deadline() {
        let mut store = new_store();
        set_expiring(&mut store, "session", b"token");
        set_persistent(&mut store, "session", b"permanent");

        store.clock().advance(TTL_MS);

        assert_eq!(read_value(&store, "session"), Some(b"permanent".to_vec()));
    }

    #[test]
    fn recreating_an_expired_key_resets_its_version() {
        let mut store = new_store();
        set_persistent(&mut store, "session", b"first");
        set_expiring(&mut store, "session", b"second");
        store.clock().advance(TTL_MS);

        let meta = set_persistent(&mut store, "session", b"third");

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn delete_returns_false_for_an_expired_key() {
        let mut store = new_store();
        set_expiring(&mut store, "session", b"token");
        store.clock().advance(TTL_MS);

        let is_deleted = store.delete("session");

        assert_eq!(is_deleted, Ok(false));
    }

    #[test]
    fn expired_keys_are_not_counted_as_live() {
        let mut store = new_store();
        set_expiring(&mut store, "session", b"token");

        store.clock().advance(TTL_MS);

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn purge_expired_removes_only_expired_base_entries() {
        let mut store = new_store();
        set_expiring(&mut store, "session:1", b"token");
        set_expiring(&mut store, "session:2", b"token");
        set_persistent(&mut store, "user", b"alice");
        store.clock().advance(TTL_MS);

        let purged_count = store.purge_expired();
        let repeated_purge_count = store.purge_expired();

        assert_eq!(purged_count, 2);
        assert_eq!(repeated_purge_count, 0);
        assert_eq!(scan_keys(&store, "", None), ["user"]);
    }
}

mod conditional_set {
    use super::*;

    const KEY: &str = "config";

    type ConditionCase = (&'static str, SetOptions, Result<u64, StoreError>);

    /// Conditions and outcomes shared by every state in which no live key exists.
    fn cases_without_live_key() -> Vec<ConditionCase> {
        vec![
            ("only_if_absent", only_if_absent(), Ok(1)),
            ("only_if_present", only_if_present(), Err(key_not_found())),
            (
                "expected_version",
                expected_version(1),
                Err(version_mismatch(1, None)),
            ),
            (
                "only_if_absent and only_if_present",
                SetOptions {
                    only_if_present: true,
                    ..only_if_absent()
                },
                Err(key_not_found()),
            ),
            (
                "only_if_present and expected_version",
                SetOptions {
                    only_if_present: true,
                    ..expected_version(1)
                },
                Err(key_not_found()),
            ),
            (
                "only_if_absent and expected_version",
                SetOptions {
                    only_if_absent: true,
                    ..expected_version(1)
                },
                Err(version_mismatch(1, None)),
            ),
        ]
    }

    fn only_if_absent() -> SetOptions {
        SetOptions {
            only_if_absent: true,
            ..SetOptions::default()
        }
    }

    fn only_if_present() -> SetOptions {
        SetOptions {
            only_if_present: true,
            ..SetOptions::default()
        }
    }

    fn expected_version(version: u64) -> SetOptions {
        SetOptions {
            expected_version: Some(version),
            ..SetOptions::default()
        }
    }

    fn key_already_exists() -> StoreError {
        StoreError::KeyAlreadyExists {
            key: KEY.to_string(),
        }
    }

    fn key_not_found() -> StoreError {
        StoreError::KeyNotFound {
            key: KEY.to_string(),
        }
    }

    fn version_mismatch(expected: u64, actual: Option<u64>) -> StoreError {
        StoreError::VersionMismatch {
            key: KEY.to_string(),
            expected,
            actual,
        }
    }

    #[test]
    fn conditions_on_an_absent_key_follow_validation_order() {
        for (condition, options, expected_version) in cases_without_live_key() {
            let mut store = new_store();

            let result = store.set(KEY, b"new".to_vec(), options);

            let version = result.map(|meta| meta.version);
            assert_eq!(version, expected_version, "condition: {condition}");
        }
    }

    #[test]
    fn conditions_treat_an_expired_key_as_absent() {
        for (condition, options, expected_version) in cases_without_live_key() {
            let mut store = new_store();
            set_expiring(&mut store, KEY, b"old");
            store.clock().advance(TTL_MS);

            let result = store.set(KEY, b"new".to_vec(), options);

            let version = result.map(|meta| meta.version);
            assert_eq!(version, expected_version, "condition: {condition}");
        }
    }

    #[test]
    fn conditions_on_a_live_key_follow_validation_order() {
        let cases: Vec<ConditionCase> = vec![
            (
                "only_if_absent",
                only_if_absent(),
                Err(key_already_exists()),
            ),
            ("only_if_present", only_if_present(), Ok(2)),
            ("matching expected_version", expected_version(1), Ok(2)),
            (
                "mismatched expected_version",
                expected_version(7),
                Err(version_mismatch(7, Some(1))),
            ),
            (
                "only_if_absent and only_if_present",
                SetOptions {
                    only_if_present: true,
                    ..only_if_absent()
                },
                Err(key_already_exists()),
            ),
            (
                "only_if_absent and mismatched expected_version",
                SetOptions {
                    only_if_absent: true,
                    ..expected_version(7)
                },
                Err(key_already_exists()),
            ),
            (
                "only_if_present and matching expected_version",
                SetOptions {
                    only_if_present: true,
                    ..expected_version(1)
                },
                Ok(2),
            ),
        ];

        for (condition, options, expected_version) in cases {
            let mut store = new_store();
            set_persistent(&mut store, KEY, b"old");

            let result = store.set(KEY, b"new".to_vec(), options);

            let version = result.map(|meta| meta.version);
            assert_eq!(version, expected_version, "condition: {condition}");
        }
    }

    #[test]
    fn failed_set_leaves_the_store_unchanged() {
        let mut store = new_store();
        set_expiring(&mut store, KEY, b"old");
        let entries_before = store.scan_prefix("", None);

        let overwrite_result = store.set(KEY, b"new".to_vec(), expected_version(7));
        let create_result = store.set("other", b"new".to_vec(), only_if_present());

        assert!(overwrite_result.is_err());
        assert!(create_result.is_err());
        assert_eq!(store.scan_prefix("", None), entries_before);
    }
}

mod conditional_delete {
    use super::*;

    fn version_mismatch(expected: u64, actual: Option<u64>) -> StoreError {
        StoreError::VersionMismatch {
            key: "user".to_string(),
            expected,
            actual,
        }
    }

    #[test]
    fn matching_version_deletes_the_key() {
        let mut store = new_store();
        let meta = set_persistent(&mut store, "user", b"alice");

        let result = store.delete_if_version("user", meta.version);

        assert_eq!(result, Ok(true));
        assert_eq!(read_entry(&store, "user"), None);
    }

    #[test]
    fn mismatched_version_keeps_the_key() {
        let mut store = new_store();
        set_persistent(&mut store, "user", b"alice");

        let result = store.delete_if_version("user", 7);

        assert_eq!(result, Err(version_mismatch(7, Some(1))));
        assert_eq!(read_value(&store, "user"), Some(b"alice".to_vec()));
    }

    #[test]
    fn absent_key_reports_no_actual_version() {
        let mut store = new_store();

        let result = store.delete_if_version("user", 1);

        assert_eq!(result, Err(version_mismatch(1, None)));
    }

    #[test]
    fn expired_key_reports_no_actual_version() {
        let mut store = new_store();
        let meta = set_expiring(&mut store, "user", b"alice");
        store.clock().advance(TTL_MS);

        let result = store.delete_if_version("user", meta.version);

        assert_eq!(result, Err(version_mismatch(1, None)));
    }
}

mod prefix_scan {
    use super::*;

    fn new_populated_store() -> KvStore<ManualClock> {
        let mut store = new_store();
        for key in ["user:2", "zone", "user:10", "account", "user:1"] {
            set_persistent(&mut store, key, b"base");
        }

        store
    }

    #[test]
    fn empty_prefix_returns_all_keys_in_lexicographic_order() {
        let store = new_populated_store();

        let keys = scan_keys(&store, "", None);

        assert_eq!(keys, ["account", "user:1", "user:10", "user:2", "zone"]);
    }

    #[test]
    fn specific_prefix_returns_only_matching_keys() {
        let store = new_populated_store();

        let keys = scan_keys(&store, "user:", None);

        assert_eq!(keys, ["user:1", "user:10", "user:2"]);
    }

    #[test]
    fn zero_limit_returns_no_entries() {
        let store = new_populated_store();

        let entries = store.scan_prefix("user:", Some(0));

        assert!(entries.is_empty());
    }

    #[test]
    fn positive_limit_returns_the_first_matching_keys() {
        let store = new_populated_store();

        let keys = scan_keys(&store, "user:", Some(2));

        assert_eq!(keys, ["user:1", "user:10"]);
    }

    #[test]
    fn hidden_keys_do_not_consume_the_limit() {
        let mut store = new_store();
        set_expiring(&mut store, "user:1", b"expired");
        set_persistent(&mut store, "user:2", b"deleted");
        set_persistent(&mut store, "user:3", b"live");
        store.clock().advance(TTL_MS);
        store.begin();
        store.delete("user:2").unwrap();

        let keys = scan_keys(&store, "user:", Some(1));

        assert_eq!(keys, ["user:3"]);
    }

    #[test]
    fn expired_keys_are_excluded() {
        let mut store = new_populated_store();
        set_expiring(&mut store, "user:1", b"expired");
        store.clock().advance(TTL_MS);

        let keys = scan_keys(&store, "user:", None);

        assert_eq!(keys, ["user:10", "user:2"]);
    }

    #[test]
    fn active_transaction_changes_are_merged_without_duplicates() {
        let mut store = new_populated_store();
        store.begin();
        set_persistent(&mut store, "user:15", b"inserted");
        set_persistent(&mut store, "user:2", b"updated");
        store.delete("user:1").unwrap();

        let entries = store.scan_prefix("user:", None);

        let keys_and_values: Vec<(&str, &[u8])> = entries
            .iter()
            .map(|entry| (entry.key.as_str(), entry.value.as_slice()))
            .collect();
        let expected_keys_and_values: Vec<(&str, &[u8])> = vec![
            ("user:10", b"base"),
            ("user:15", b"inserted"),
            ("user:2", b"updated"),
        ];
        assert_eq!(keys_and_values, expected_keys_and_values);
    }
}

mod transactions {
    use super::*;

    mod visibility {
        use super::*;

        #[test]
        fn tx_depth_tracks_begin_commit_and_rollback() {
            let mut store = new_store();
            let mut observed_depths = vec![store.tx_depth()];

            store.begin();
            observed_depths.push(store.tx_depth());
            store.begin();
            observed_depths.push(store.tx_depth());
            store.commit().unwrap();
            observed_depths.push(store.tx_depth());
            store.rollback().unwrap();
            observed_depths.push(store.tx_depth());

            assert_eq!(observed_depths, [0, 1, 2, 1, 0]);
        }

        #[test]
        fn reads_resolve_each_key_from_the_innermost_layer_outward() {
            let mut store = new_store();
            set_persistent(&mut store, "a", b"base");
            set_persistent(&mut store, "b", b"base");
            set_persistent(&mut store, "c", b"base");
            store.begin();
            set_persistent(&mut store, "b", b"outer");
            set_persistent(&mut store, "c", b"outer");
            store.begin();

            let meta = set_persistent(&mut store, "c", b"inner");

            assert_eq!(meta.version, 3);
            assert_eq!(read_value(&store, "a"), Some(b"base".to_vec()));
            assert_eq!(read_value(&store, "b"), Some(b"outer".to_vec()));
            assert_eq!(read_value(&store, "c"), Some(b"inner".to_vec()));
        }

        #[test]
        fn inner_delete_shadows_outer_and_base_entries() {
            let mut store = new_store();
            set_persistent(&mut store, "base", b"1");
            store.begin();
            set_persistent(&mut store, "outer", b"2");
            store.begin();

            store.delete("base").unwrap();
            store.delete("outer").unwrap();

            assert_eq!(read_entry(&store, "base"), None);
            assert_eq!(read_entry(&store, "outer"), None);
            assert!(store.is_empty());
        }

        #[test]
        fn len_reflects_uncommitted_changes() {
            let mut store = new_store();
            set_persistent(&mut store, "deleted", b"1");
            set_persistent(&mut store, "updated", b"1");
            store.begin();
            store.delete("deleted").unwrap();
            set_persistent(&mut store, "updated", b"2");
            set_persistent(&mut store, "inserted", b"1");
            set_persistent(&mut store, "inserted_too", b"1");

            let live_key_count = store.len();

            assert_eq!(live_key_count, 3);
        }

        #[test]
        fn expired_inner_entry_shadows_a_live_base_entry() {
            let mut store = new_store();
            set_persistent(&mut store, "session", b"base");
            store.begin();
            set_expiring(&mut store, "session", b"inner");

            store.clock().advance(TTL_MS);

            assert_eq!(read_entry(&store, "session"), None);
        }
    }

    mod commit {
        use super::*;

        #[test]
        fn commit_without_a_transaction_fails() {
            let mut store = new_store();

            let result = store.commit();

            assert_eq!(result, Err(StoreError::NoActiveTransaction));
        }

        #[test]
        fn single_commit_applies_writes_and_deletes_to_base() {
            let mut store = new_store();
            set_persistent(&mut store, "deleted", b"base");
            set_persistent(&mut store, "updated", b"base");
            store.begin();
            store.delete("deleted").unwrap();
            set_persistent(&mut store, "updated", b"changed");

            store.commit().unwrap();

            let updated_entry = read_entry(&store, "updated").unwrap();
            assert_eq!(updated_entry.value, b"changed");
            assert_eq!(updated_entry.meta.version, 2);
            assert_eq!(scan_keys(&store, "", None), ["updated"]);
        }

        #[test]
        fn inner_commit_is_discarded_by_outer_rollback() {
            let mut store = new_store();
            set_persistent(&mut store, "user", b"base");
            store.begin();
            store.begin();
            set_persistent(&mut store, "user", b"inner");
            store.commit().unwrap();
            let value_after_inner_commit = read_value(&store, "user");

            store.rollback().unwrap();

            assert_eq!(value_after_inner_commit, Some(b"inner".to_vec()));
            assert_eq!(read_value(&store, "user"), Some(b"base".to_vec()));
        }

        #[test]
        fn inner_delete_still_shadows_base_after_commit_into_parent() {
            let mut store = new_store();
            set_persistent(&mut store, "user", b"base");
            store.begin();
            set_persistent(&mut store, "user", b"outer");
            store.begin();
            store.delete("user").unwrap();

            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 1);
            assert_eq!(read_entry(&store, "user"), None);
        }

        #[test]
        fn three_level_commit_applies_every_layer_to_base() {
            let mut store = new_store();
            set_persistent(&mut store, "base", b"0");
            store.begin();
            set_persistent(&mut store, "first", b"1");
            store.begin();
            set_persistent(&mut store, "second", b"2");
            store.begin();
            set_persistent(&mut store, "third", b"3");
            store.delete("base").unwrap();

            store.commit().unwrap();
            store.commit().unwrap();
            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(scan_keys(&store, "", None), ["first", "second", "third"]);
        }
    }

    mod rollback {
        use super::*;

        #[test]
        fn rollback_without_a_transaction_fails() {
            let mut store = new_store();

            let result = store.rollback();

            assert_eq!(result, Err(StoreError::NoActiveTransaction));
        }

        #[test]
        fn rollback_restores_base_values_versions_and_deadlines() {
            let mut store = new_store();
            set_expiring(&mut store, "deleted", b"base");
            set_expiring(&mut store, "updated", b"base");
            let entries_before = store.scan_prefix("", None);
            store.begin();
            store.delete("deleted").unwrap();
            set_persistent(&mut store, "updated", b"changed");
            set_persistent(&mut store, "inserted", b"new");

            store.rollback().unwrap();

            assert_eq!(store.scan_prefix("", None), entries_before);
        }

        #[test]
        fn inner_rollback_preserves_outer_changes_for_commit() {
            let mut store = new_store();
            store.begin();
            set_persistent(&mut store, "user", b"outer");
            store.begin();
            set_persistent(&mut store, "user", b"inner");

            store.rollback().unwrap();
            store.commit().unwrap();

            assert_eq!(read_value(&store, "user"), Some(b"outer".to_vec()));
        }

        #[test]
        fn middle_rollback_discards_the_committed_third_level() {
            let mut store = new_store();
            store.begin();
            set_persistent(&mut store, "first", b"1");
            store.begin();
            set_persistent(&mut store, "second", b"2");
            store.begin();
            set_persistent(&mut store, "third", b"3");

            store.commit().unwrap();
            store.rollback().unwrap();
            store.commit().unwrap();

            assert_eq!(scan_keys(&store, "", None), ["first"]);
        }
    }

    mod purge {
        use super::*;

        #[test]
        fn purge_counts_only_expired_entries_in_the_innermost_layer() {
            let mut store = new_store();
            set_expiring(&mut store, "base", b"0");
            store.begin();
            set_expiring(&mut store, "outer", b"1");
            store.begin();
            set_expiring(&mut store, "inner:1", b"2");
            set_expiring(&mut store, "inner:2", b"2");
            set_persistent(&mut store, "inner:live", b"2");
            store.clock().advance(TTL_MS);

            let inner_purged_count = store.purge_expired();
            store.rollback().unwrap();
            let outer_purged_count = store.purge_expired();
            store.rollback().unwrap();
            let base_purged_count = store.purge_expired();

            assert_eq!(inner_purged_count, 2);
            assert_eq!(outer_purged_count, 1);
            assert_eq!(base_purged_count, 1);
        }

        #[test]
        fn purging_a_shadowing_entry_never_reveals_the_outer_value() {
            let mut store = new_store();
            set_persistent(&mut store, "session", b"base");
            store.begin();
            set_persistent(&mut store, "session", b"outer");
            store.begin();
            set_expiring(&mut store, "session", b"inner");
            store.clock().advance(TTL_MS);

            let purged_count = store.purge_expired();
            let entry_after_purge = read_entry(&store, "session");
            store.commit().unwrap();
            let entry_after_inner_commit = read_entry(&store, "session");
            store.commit().unwrap();
            let entry_after_outer_commit = read_entry(&store, "session");

            assert_eq!(purged_count, 1);
            assert_eq!(entry_after_purge, None);
            assert_eq!(entry_after_inner_commit, None);
            assert_eq!(entry_after_outer_commit, None);
        }
    }
}

mod clock {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn read_unix_epoch_ms() -> u64 {
        let elapsed = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system time should be after the Unix epoch");

        u64::try_from(elapsed.as_millis()).expect("current time should fit in u64")
    }

    #[test]
    fn system_clock_returns_unix_epoch_milliseconds() {
        let earliest_ms = read_unix_epoch_ms();

        let observed_ms = SystemClock.now_ms();

        let latest_ms = read_unix_epoch_ms();
        assert!((earliest_ms..=latest_ms).contains(&observed_ms));
    }

    #[test]
    fn manual_clock_advance_adds_to_the_current_time() {
        let clock = ManualClock::new(START_MS);

        clock.advance(25);

        assert_eq!(clock.now_ms(), START_MS + 25);
    }

    #[test]
    fn manual_clock_advance_saturates_at_the_maximum_timestamp() {
        let clock = ManualClock::new(u64::MAX - 1);

        clock.advance(2);

        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn manual_clock_set_replaces_the_current_time() {
        let clock = ManualClock::new(START_MS);

        clock.set(5);

        assert_eq!(clock.now_ms(), 5);
    }
}

mod error {
    use super::*;
    use std::error::Error;

    #[test]
    fn display_describes_each_error_with_its_details() {
        let cases: Vec<(StoreError, Vec<&str>)> = vec![
            (StoreError::EmptyKey, vec!["key", "empty"]),
            (StoreError::NoActiveTransaction, vec!["transaction"]),
            (
                StoreError::VersionMismatch {
                    key: "user:42".to_string(),
                    expected: 7,
                    actual: Some(3),
                },
                vec!["user:42", "7", "3"],
            ),
            (
                StoreError::VersionMismatch {
                    key: "user:42".to_string(),
                    expected: 7,
                    actual: None,
                },
                vec!["user:42", "7"],
            ),
            (
                StoreError::KeyAlreadyExists {
                    key: "user:42".to_string(),
                },
                vec!["user:42", "exists"],
            ),
            (
                StoreError::KeyNotFound {
                    key: "user:42".to_string(),
                },
                vec!["user:42", "not"],
            ),
        ];

        for (store_error, expected_fragments) in cases {
            let error: &dyn Error = &store_error;

            let message = error.to_string().to_lowercase();

            for fragment in expected_fragments {
                assert!(
                    message.contains(fragment),
                    "{message:?} should contain {fragment:?}"
                );
            }
        }
    }
}
