//! Integration tests for the transactional key-value store, driven through its public API.

use p2_kv_store::{Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError};

const START_MS: u64 = 1_000;

fn new_store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(START_MS))
}

fn put(store: &mut KvStore<ManualClock>, key: &str, value: &str) -> EntryMeta {
    store
        .set(key, value.as_bytes().to_vec(), SetOptions::default())
        .expect("unconditional set should succeed")
}

fn put_with_ttl(
    store: &mut KvStore<ManualClock>,
    key: &str,
    value: &str,
    ttl_ms: u64,
) -> EntryMeta {
    let options = SetOptions {
        ttl_ms: Some(ttl_ms),
        ..SetOptions::default()
    };

    store
        .set(key, value.as_bytes().to_vec(), options)
        .expect("unconditional set should succeed")
}

fn read(store: &KvStore<ManualClock>, key: &str) -> Option<Entry> {
    store.get(key).expect("get with a valid key should succeed")
}

fn scan_keys(store: &KvStore<ManualClock>, prefix: &str, limit: Option<usize>) -> Vec<String> {
    store
        .scan_prefix(prefix, limit)
        .into_iter()
        .map(|entry| entry.key)
        .collect()
}

fn persistent_entry(key: &str, value: &str, version: u64) -> Entry {
    Entry {
        key: key.to_string(),
        value: value.as_bytes().to_vec(),
        meta: EntryMeta {
            version,
            expires_at_ms: None,
        },
    }
}

fn version_mismatch(key: &str, expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: key.to_string(),
        expected,
        actual,
    }
}

fn already_exists(key: &str) -> StoreError {
    StoreError::KeyAlreadyExists {
        key: key.to_string(),
    }
}

fn not_found(key: &str) -> StoreError {
    StoreError::KeyNotFound {
        key: key.to_string(),
    }
}

mod basic {
    use super::*;

    #[test]
    fn new_store_is_empty() {
        let store = new_store();

        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.tx_depth(), 0);
    }

    #[test]
    fn get_returns_none_for_absent_key() {
        let store = new_store();

        assert_eq!(read(&store, "missing"), None);
    }

    #[test]
    fn get_returns_the_stored_entry() {
        let mut store = new_store();

        put(&mut store, "name", "ada");

        assert_eq!(
            read(&store, "name"),
            Some(persistent_entry("name", "ada", 1))
        );
    }

    #[test]
    fn set_returns_metadata_with_incrementing_versions() {
        let mut store = new_store();

        let first = put(&mut store, "name", "ada");
        let second = put(&mut store, "name", "grace");
        let third = put(&mut store, "name", "edsger");

        assert_eq!([first.version, second.version, third.version], [1, 2, 3]);
    }

    #[test]
    fn overwrite_replaces_the_value() {
        let mut store = new_store();
        put(&mut store, "name", "ada");

        put(&mut store, "name", "grace");

        assert_eq!(
            read(&store, "name"),
            Some(persistent_entry("name", "grace", 2))
        );
    }

    #[test]
    fn versions_are_tracked_per_key() {
        let mut store = new_store();
        put(&mut store, "a", "1");
        put(&mut store, "a", "2");

        let other = put(&mut store, "b", "1");

        assert_eq!(other.version, 1);
    }

    #[test]
    fn delete_removes_a_live_key() {
        let mut store = new_store();
        put(&mut store, "name", "ada");

        let deleted = store.delete("name");

        assert_eq!(deleted, Ok(true));
        assert_eq!(read(&store, "name"), None);
    }

    #[test]
    fn delete_returns_false_for_absent_key() {
        let mut store = new_store();

        assert_eq!(store.delete("missing"), Ok(false));
    }

    #[test]
    fn recreating_a_deleted_key_resets_its_version() {
        let mut store = new_store();
        put(&mut store, "name", "ada");
        put(&mut store, "name", "grace");
        store.delete("name").unwrap();

        let recreated = put(&mut store, "name", "edsger");

        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn len_counts_distinct_live_keys() {
        let mut store = new_store();
        put(&mut store, "a", "1");
        put(&mut store, "a", "2");
        put(&mut store, "b", "1");
        put(&mut store, "c", "1");

        store.delete("c").unwrap();

        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn get_rejects_empty_key() {
        let store = new_store();

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
    }

    #[test]
    fn set_rejects_empty_key() {
        let mut store = new_store();

        let result = store.set("", b"value".to_vec(), SetOptions::default());

        assert_eq!(result, Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }

    #[test]
    fn set_reports_empty_key_before_failed_conditions() {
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
    fn delete_rejects_empty_key() {
        let mut store = new_store();

        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
    }

    #[test]
    fn delete_if_version_rejects_empty_key() {
        let mut store = new_store();

        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    }
}

mod ttl {
    use super::*;

    #[test]
    fn expiry_is_computed_from_the_current_time() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "session", "token", 100);

        assert_eq!(meta.expires_at_ms, Some(START_MS + 100));
    }

    #[test]
    fn entry_is_visible_just_before_expiry() {
        let mut store = new_store();
        put_with_ttl(&mut store, "session", "token", 100);

        store.clock().advance(99);

        assert!(read(&store, "session").is_some());
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn entry_is_invisible_at_the_exact_expiry_time() {
        let mut store = new_store();
        put_with_ttl(&mut store, "session", "token", 100);

        store.clock().set(START_MS + 100);

        assert_eq!(read(&store, "session"), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "session", "token", 0);

        assert_eq!(meta.expires_at_ms, Some(START_MS));
        assert_eq!(read(&store, "session"), None);
    }

    #[test]
    fn entry_without_ttl_never_expires() {
        let mut store = new_store();
        put(&mut store, "config", "on");

        store.clock().set(u64::MAX);

        assert_eq!(
            read(&store, "config"),
            Some(persistent_entry("config", "on", 1))
        );
    }

    #[test]
    fn overwrite_without_ttl_clears_the_expiry() {
        let mut store = new_store();
        put_with_ttl(&mut store, "session", "old", 100);

        put(&mut store, "session", "new");
        store.clock().advance(100);

        assert_eq!(
            read(&store, "session"),
            Some(persistent_entry("session", "new", 2))
        );
    }

    #[test]
    fn expiry_saturates_at_the_maximum_timestamp() {
        let mut store = KvStore::new(ManualClock::new(u64::MAX - 5));

        let meta = put_with_ttl(&mut store, "session", "token", 10);

        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert!(read(&store, "session").is_some());
    }

    #[test]
    fn manual_clock_advance_saturates_at_the_maximum_timestamp() {
        let clock = ManualClock::new(u64::MAX - 5);

        clock.advance(10);

        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn recreating_an_expired_key_resets_its_version() {
        let mut store = new_store();
        put(&mut store, "session", "first");
        put_with_ttl(&mut store, "session", "second", 100);
        store.clock().advance(100);

        let recreated = put(&mut store, "session", "third");

        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn delete_returns_false_for_expired_key() {
        let mut store = new_store();
        put_with_ttl(&mut store, "session", "token", 100);
        store.clock().advance(100);

        assert_eq!(store.delete("session"), Ok(false));
    }

    #[test]
    fn purge_removes_only_expired_entries() {
        let mut store = new_store();
        put_with_ttl(&mut store, "short-a", "1", 100);
        put_with_ttl(&mut store, "short-b", "1", 100);
        put_with_ttl(&mut store, "long", "1", 200);
        put(&mut store, "forever", "1");
        store.clock().advance(100);

        let purged = store.purge_expired();

        assert_eq!(purged, 2);
        assert_eq!(scan_keys(&store, "", None), ["forever", "long"]);
    }

    #[test]
    fn repeated_purge_removes_nothing() {
        let mut store = new_store();
        put_with_ttl(&mut store, "session", "token", 100);
        store.clock().advance(100);
        store.purge_expired();

        assert_eq!(store.purge_expired(), 0);
    }
}

mod conditional_set {
    use super::*;

    fn if_absent() -> SetOptions {
        SetOptions {
            only_if_absent: true,
            ..SetOptions::default()
        }
    }

    fn if_present() -> SetOptions {
        SetOptions {
            only_if_present: true,
            ..SetOptions::default()
        }
    }

    fn if_version(expected_version: u64) -> SetOptions {
        SetOptions {
            expected_version: Some(expected_version),
            ..SetOptions::default()
        }
    }

    fn store_with_live_key() -> KvStore<ManualClock> {
        let mut store = new_store();
        put(&mut store, "key", "old");
        put(&mut store, "key", "current");
        store
    }

    fn store_with_expired_key() -> KvStore<ManualClock> {
        let mut store = new_store();
        put_with_ttl(&mut store, "key", "expired", 100);
        store.clock().advance(100);
        store
    }

    /// Attempts to write "new" to "key" and returns the resulting version.
    fn try_set(store: &mut KvStore<ManualClock>, options: SetOptions) -> Result<u64, StoreError> {
        store
            .set("key", b"new".to_vec(), options)
            .map(|meta| meta.version)
    }

    #[test]
    fn only_if_absent_creates_an_absent_key() {
        let mut store = new_store();

        assert_eq!(try_set(&mut store, if_absent()), Ok(1));
    }

    #[test]
    fn only_if_absent_rejects_a_live_key() {
        let mut store = store_with_live_key();

        assert_eq!(try_set(&mut store, if_absent()), Err(already_exists("key")));
    }

    #[test]
    fn only_if_absent_recreates_an_expired_key() {
        let mut store = store_with_expired_key();

        assert_eq!(try_set(&mut store, if_absent()), Ok(1));
    }

    #[test]
    fn only_if_present_rejects_an_absent_key() {
        let mut store = new_store();

        assert_eq!(try_set(&mut store, if_present()), Err(not_found("key")));
    }

    #[test]
    fn only_if_present_overwrites_a_live_key() {
        let mut store = store_with_live_key();

        assert_eq!(try_set(&mut store, if_present()), Ok(3));
    }

    #[test]
    fn only_if_present_rejects_an_expired_key() {
        let mut store = store_with_expired_key();

        assert_eq!(try_set(&mut store, if_present()), Err(not_found("key")));
    }

    #[test]
    fn expected_version_rejects_an_absent_key() {
        let mut store = new_store();

        assert_eq!(
            try_set(&mut store, if_version(1)),
            Err(version_mismatch("key", 1, None))
        );
    }

    #[test]
    fn matching_expected_version_overwrites_a_live_key() {
        let mut store = store_with_live_key();

        assert_eq!(try_set(&mut store, if_version(2)), Ok(3));
    }

    #[test]
    fn stale_expected_version_rejects_a_live_key() {
        let mut store = store_with_live_key();

        assert_eq!(
            try_set(&mut store, if_version(1)),
            Err(version_mismatch("key", 1, Some(2)))
        );
    }

    #[test]
    fn expected_version_rejects_an_expired_key() {
        let mut store = store_with_expired_key();

        assert_eq!(
            try_set(&mut store, if_version(1)),
            Err(version_mismatch("key", 1, None))
        );
    }

    #[test]
    fn absent_and_present_together_always_fail() {
        let contradictory = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            ..SetOptions::default()
        };
        let cases = [
            ("live", store_with_live_key(), already_exists("key")),
            ("absent", new_store(), not_found("key")),
            ("expired", store_with_expired_key(), not_found("key")),
        ];

        for (key_state, mut store, expected_error) in cases {
            let result = try_set(&mut store, contradictory.clone());

            assert_eq!(result, Err(expected_error), "{key_state} key");
        }
    }

    #[test]
    fn only_if_absent_is_checked_before_expected_version() {
        let mut store = store_with_live_key();
        let options = SetOptions {
            only_if_absent: true,
            ..if_version(1)
        };

        assert_eq!(try_set(&mut store, options), Err(already_exists("key")));
    }

    #[test]
    fn only_if_present_is_checked_before_expected_version() {
        let mut store = new_store();
        let options = SetOptions {
            only_if_present: true,
            ..if_version(1)
        };

        assert_eq!(try_set(&mut store, options), Err(not_found("key")));
    }

    #[test]
    fn only_if_absent_with_expected_version_fails_on_an_absent_key() {
        let mut store = new_store();
        let options = SetOptions {
            only_if_absent: true,
            ..if_version(1)
        };

        assert_eq!(
            try_set(&mut store, options),
            Err(version_mismatch("key", 1, None))
        );
    }

    #[test]
    fn only_if_present_with_matching_version_overwrites_a_live_key() {
        let mut store = store_with_live_key();
        let options = SetOptions {
            only_if_present: true,
            ..if_version(2)
        };

        assert_eq!(try_set(&mut store, options), Ok(3));
    }

    #[test]
    fn failed_set_leaves_a_live_entry_unchanged() {
        let mut store = new_store();
        put_with_ttl(&mut store, "key", "current", 100);
        let entries_before = store.scan_prefix("", None);
        let options = SetOptions {
            ttl_ms: Some(500),
            ..if_version(9)
        };

        let result = try_set(&mut store, options);

        assert!(result.is_err());
        assert_eq!(store.scan_prefix("", None), entries_before);
    }

    #[test]
    fn failed_set_leaves_an_absent_key_absent() {
        let mut store = new_store();

        let result = try_set(&mut store, if_present());

        assert!(result.is_err());
        assert!(store.is_empty());
    }

    #[test]
    fn failed_set_does_not_discard_an_expired_entry() {
        let mut store = store_with_expired_key();

        let result = try_set(&mut store, if_present());

        assert!(result.is_err());
        assert_eq!(store.purge_expired(), 1);
    }

    #[test]
    fn conditions_see_uncommitted_transaction_state() {
        let mut store = store_with_live_key();
        store.begin();
        store.delete("key").unwrap();

        assert_eq!(try_set(&mut store, if_absent()), Ok(1));
    }
}

mod delete_if_version {
    use super::*;

    #[test]
    fn matching_version_deletes_the_key() {
        let mut store = new_store();
        put(&mut store, "key", "value");

        let result = store.delete_if_version("key", 1);

        assert_eq!(result, Ok(true));
        assert_eq!(read(&store, "key"), None);
    }

    #[test]
    fn mismatched_version_keeps_the_key() {
        let mut store = new_store();
        put(&mut store, "key", "old");
        put(&mut store, "key", "current");

        let result = store.delete_if_version("key", 1);

        assert_eq!(result, Err(version_mismatch("key", 1, Some(2))));
        assert_eq!(
            read(&store, "key"),
            Some(persistent_entry("key", "current", 2))
        );
    }

    #[test]
    fn absent_key_is_a_version_mismatch() {
        let mut store = new_store();

        let result = store.delete_if_version("key", 1);

        assert_eq!(result, Err(version_mismatch("key", 1, None)));
    }

    #[test]
    fn expired_key_is_a_version_mismatch() {
        let mut store = new_store();
        put_with_ttl(&mut store, "key", "value", 100);
        store.clock().advance(100);

        let result = store.delete_if_version("key", 1);

        assert_eq!(result, Err(version_mismatch("key", 1, None)));
    }
}

mod scan_prefix {
    use super::*;

    fn store_with_users() -> KvStore<ManualClock> {
        let mut store = new_store();
        for key in ["user:3", "zebra", "user:1", "apple", "user:2"] {
            put(&mut store, key, "base");
        }
        store
    }

    #[test]
    fn empty_prefix_returns_all_keys_in_order() {
        let store = store_with_users();

        assert_eq!(
            scan_keys(&store, "", None),
            ["apple", "user:1", "user:2", "user:3", "zebra"]
        );
    }

    #[test]
    fn specific_prefix_returns_only_matching_keys_in_order() {
        let store = store_with_users();

        assert_eq!(
            scan_keys(&store, "user:", None),
            ["user:1", "user:2", "user:3"]
        );
    }

    #[test]
    fn unmatched_prefix_returns_nothing() {
        let store = store_with_users();

        assert!(store.scan_prefix("order:", None).is_empty());
    }

    #[test]
    fn keys_are_ordered_lexicographically_not_numerically() {
        let mut store = new_store();
        for key in ["k2", "k10", "k", "K1", "k\u{e9}"] {
            put(&mut store, key, "value");
        }

        assert_eq!(
            scan_keys(&store, "", None),
            ["K1", "k", "k10", "k2", "k\u{e9}"]
        );
    }

    #[test]
    fn returned_entries_carry_value_and_metadata() {
        let mut store = new_store();
        put(&mut store, "key", "old");
        put(&mut store, "key", "current");

        let entries = store.scan_prefix("k", None);

        assert_eq!(entries, [persistent_entry("key", "current", 2)]);
    }

    #[test]
    fn zero_limit_returns_nothing() {
        let store = store_with_users();

        assert!(store.scan_prefix("", Some(0)).is_empty());
    }

    #[test]
    fn limit_keeps_the_first_matching_keys() {
        let store = store_with_users();

        assert_eq!(scan_keys(&store, "user:", Some(2)), ["user:1", "user:2"]);
    }

    #[test]
    fn limit_above_the_match_count_returns_all_matches() {
        let store = store_with_users();

        assert_eq!(
            scan_keys(&store, "user:", Some(10)),
            ["user:1", "user:2", "user:3"]
        );
    }

    #[test]
    fn expired_keys_are_excluded_and_do_not_use_up_the_limit() {
        let mut store = store_with_users();
        put_with_ttl(&mut store, "user:1", "short", 100);
        store.clock().advance(100);

        assert_eq!(scan_keys(&store, "user:", Some(2)), ["user:2", "user:3"]);
    }

    #[test]
    fn keys_deleted_in_a_transaction_are_excluded_and_do_not_use_up_the_limit() {
        let mut store = store_with_users();
        store.begin();
        store.delete("user:1").unwrap();

        assert_eq!(scan_keys(&store, "user:", Some(2)), ["user:2", "user:3"]);
    }

    #[test]
    fn keys_inserted_in_a_transaction_are_merged_in_order() {
        let mut store = store_with_users();
        store.begin();
        put(&mut store, "user:15", "inserted");

        assert_eq!(
            scan_keys(&store, "user:", None),
            ["user:1", "user:15", "user:2", "user:3"]
        );
    }

    #[test]
    fn keys_updated_in_nested_transactions_appear_once_with_the_innermost_value() {
        let mut store = new_store();
        put(&mut store, "key", "base");
        store.begin();
        put(&mut store, "key", "outer");
        store.begin();
        put(&mut store, "key", "inner");

        let entries = store.scan_prefix("", None);

        assert_eq!(entries, [persistent_entry("key", "inner", 3)]);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_without_a_transaction_fails() {
        let mut store = new_store();

        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn rollback_without_a_transaction_fails() {
        let mut store = new_store();

        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn depth_follows_begin_commit_and_rollback() {
        let mut store = new_store();
        let mut depths = Vec::new();

        store.begin();
        depths.push(store.tx_depth());
        store.begin();
        depths.push(store.tx_depth());
        store.begin();
        depths.push(store.tx_depth());
        store.commit().unwrap();
        depths.push(store.tx_depth());
        store.rollback().unwrap();
        depths.push(store.tx_depth());
        store.commit().unwrap();
        depths.push(store.tx_depth());

        assert_eq!(depths, [1, 2, 3, 2, 1, 0]);
    }

    mod single_level {
        use super::*;

        #[test]
        fn reads_see_uncommitted_writes() {
            let mut store = new_store();
            put(&mut store, "key", "base");
            store.begin();

            put(&mut store, "key", "updated");
            put(&mut store, "extra", "inserted");

            assert_eq!(
                read(&store, "key"),
                Some(persistent_entry("key", "updated", 2))
            );
            assert_eq!(store.len(), 2);
        }

        #[test]
        fn uncommitted_delete_shadows_the_base_entry() {
            let mut store = new_store();
            put(&mut store, "key", "base");
            store.begin();

            let deleted = store.delete("key");

            assert_eq!(deleted, Ok(true));
            assert_eq!(read(&store, "key"), None);
            assert!(store.is_empty());
        }

        #[test]
        fn deleting_a_key_twice_returns_false_the_second_time() {
            let mut store = new_store();
            put(&mut store, "key", "base");
            store.begin();
            store.delete("key").unwrap();

            assert_eq!(store.delete("key"), Ok(false));
        }

        #[test]
        fn recreating_a_key_deleted_in_the_transaction_resets_its_version() {
            let mut store = new_store();
            put(&mut store, "key", "base");
            put(&mut store, "key", "base");
            store.begin();
            store.delete("key").unwrap();

            put(&mut store, "key", "recreated");
            store.commit().unwrap();

            assert_eq!(
                read(&store, "key"),
                Some(persistent_entry("key", "recreated", 1))
            );
        }

        #[test]
        fn commit_applies_writes_and_deletes_to_the_base() {
            let mut store = new_store();
            put(&mut store, "updated", "base");
            put(&mut store, "deleted", "base");
            store.begin();
            put(&mut store, "updated", "tx");
            put(&mut store, "inserted", "tx");
            store.delete("deleted").unwrap();

            store.commit().unwrap();

            assert_eq!(
                store.scan_prefix("", None),
                [
                    persistent_entry("inserted", "tx", 1),
                    persistent_entry("updated", "tx", 2),
                ]
            );
        }

        #[test]
        fn rollback_discards_writes_and_deletes() {
            let mut store = new_store();
            put(&mut store, "updated", "base");
            put(&mut store, "deleted", "base");
            let entries_before = store.scan_prefix("", None);
            store.begin();
            put(&mut store, "updated", "tx");
            put(&mut store, "inserted", "tx");
            store.delete("deleted").unwrap();

            store.rollback().unwrap();

            assert_eq!(store.scan_prefix("", None), entries_before);
        }
    }

    mod nested {
        use super::*;

        /// Writes "base", "level1" and "level2" to "key" at depths 0, 1 and 2.
        fn store_written_at_two_levels() -> KvStore<ManualClock> {
            let mut store = new_store();
            put(&mut store, "key", "base");
            store.begin();
            put(&mut store, "key", "level1");
            store.begin();
            put(&mut store, "key", "level2");
            store
        }

        #[test]
        fn inner_reads_fall_through_to_outer_layers() {
            let mut store = new_store();
            put(&mut store, "base", "0");
            store.begin();
            put(&mut store, "level1", "1");
            store.begin();
            put(&mut store, "level2", "2");
            store.begin();

            assert_eq!(scan_keys(&store, "", None), ["base", "level1", "level2"]);
            assert_eq!(
                read(&store, "level1"),
                Some(persistent_entry("level1", "1", 1))
            );
        }

        #[test]
        fn inner_delete_shadows_an_outer_write_until_rollback() {
            let mut store = new_store();
            store.begin();
            put(&mut store, "key", "outer");
            store.begin();

            store.delete("key").unwrap();
            let entry_while_deleted = read(&store, "key");
            store.rollback().unwrap();

            assert_eq!(entry_while_deleted, None);
            assert_eq!(
                read(&store, "key"),
                Some(persistent_entry("key", "outer", 1))
            );
        }

        #[test]
        fn committed_inner_delete_reaches_the_base() {
            let mut store = new_store();
            put(&mut store, "key", "base");
            store.begin();
            store.begin();
            store.delete("key").unwrap();

            store.commit().unwrap();
            store.commit().unwrap();

            assert_eq!(read(&store, "key"), None);
        }

        #[test]
        fn inner_commit_then_outer_rollback_restores_the_original_entry() {
            let mut store = store_written_at_two_levels();

            store.commit().unwrap();
            let entry_after_inner_commit = read(&store, "key");
            store.rollback().unwrap();

            assert_eq!(
                entry_after_inner_commit,
                Some(persistent_entry("key", "level2", 3))
            );
            assert_eq!(
                read(&store, "key"),
                Some(persistent_entry("key", "base", 1))
            );
        }

        #[test]
        fn inner_rollback_then_outer_commit_keeps_only_outer_writes() {
            let mut store = store_written_at_two_levels();
            put(&mut store, "inner-only", "level2");

            store.rollback().unwrap();
            store.commit().unwrap();

            assert_eq!(
                store.scan_prefix("", None),
                [persistent_entry("key", "level1", 2)]
            );
        }

        #[test]
        fn three_level_full_commit_reaches_the_base() {
            let mut store = store_written_at_two_levels();
            store.begin();
            put(&mut store, "key", "level3");

            for _ in 0..3 {
                store.commit().unwrap();
            }

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(
                read(&store, "key"),
                Some(persistent_entry("key", "level3", 4))
            );
        }

        #[test]
        fn three_level_rollback_unwinds_one_layer_at_a_time() {
            let mut store = store_written_at_two_levels();
            store.begin();
            store.delete("key").unwrap();
            let mut restored_entries = Vec::new();

            for _ in 0..3 {
                store.rollback().unwrap();
                restored_entries.extend(read(&store, "key"));
            }

            assert_eq!(
                restored_entries,
                [
                    persistent_entry("key", "level2", 3),
                    persistent_entry("key", "level1", 2),
                    persistent_entry("key", "base", 1),
                ]
            );
        }

        #[test]
        fn middle_rollback_discards_a_committed_third_level() {
            let mut store = store_written_at_two_levels();
            store.begin();
            put(&mut store, "key", "level3");

            store.commit().unwrap();
            store.rollback().unwrap();
            store.commit().unwrap();

            assert_eq!(
                read(&store, "key"),
                Some(persistent_entry("key", "level1", 2))
            );
        }
    }

    mod expiration {
        use super::*;

        /// Shadows a persistent base entry with a transactional entry that has expired.
        fn store_with_expired_shadow() -> KvStore<ManualClock> {
            let mut store = new_store();
            put(&mut store, "key", "base");
            store.begin();
            put_with_ttl(&mut store, "key", "short", 100);
            store.clock().advance(100);
            store
        }

        #[test]
        fn expired_entry_shadows_a_live_outer_entry() {
            let store = store_with_expired_shadow();

            assert_eq!(read(&store, "key"), None);
            assert!(store.scan_prefix("", None).is_empty());
            assert_eq!(store.len(), 0);
        }

        #[test]
        fn purge_does_not_reveal_the_shadowed_outer_entry() {
            let mut store = store_with_expired_shadow();

            let purged = store.purge_expired();

            assert_eq!(purged, 1);
            assert_eq!(read(&store, "key"), None);
            assert_eq!(store.len(), 0);
        }

        #[test]
        fn rollback_after_purge_restores_the_outer_entry() {
            let mut store = store_with_expired_shadow();
            store.purge_expired();

            store.rollback().unwrap();

            assert_eq!(
                read(&store, "key"),
                Some(persistent_entry("key", "base", 1))
            );
        }

        #[test]
        fn commit_after_purge_removes_the_outer_entry() {
            let mut store = store_with_expired_shadow();
            store.purge_expired();

            store.commit().unwrap();

            assert_eq!(read(&store, "key"), None);
        }

        #[test]
        fn purge_counts_only_the_innermost_layer() {
            let mut store = new_store();
            put_with_ttl(&mut store, "base", "0", 100);
            store.begin();
            put_with_ttl(&mut store, "outer", "1", 100);
            store.begin();
            put_with_ttl(&mut store, "inner-a", "2", 100);
            put_with_ttl(&mut store, "inner-b", "2", 100);
            put(&mut store, "inner-live", "2");
            store.clock().advance(100);

            assert_eq!(store.purge_expired(), 2);
        }

        #[test]
        fn repeated_purge_in_a_transaction_removes_nothing() {
            let mut store = store_with_expired_shadow();
            store.purge_expired();

            assert_eq!(store.purge_expired(), 0);
        }

        #[test]
        fn purge_in_a_transaction_leaves_expired_base_entries_for_a_later_purge() {
            let mut store = new_store();
            put_with_ttl(&mut store, "key", "base", 100);
            store.begin();
            store.clock().advance(100);

            let purged_in_transaction = store.purge_expired();
            store.rollback().unwrap();
            let purged_in_base = store.purge_expired();

            assert_eq!(purged_in_transaction, 0);
            assert_eq!(purged_in_base, 1);
        }
    }
}

mod system_clock {
    use std::time::{SystemTime, UNIX_EPOCH};

    use p2_kv_store::{Clock, KvStore, SetOptions, SystemClock};

    fn unix_time_ms() -> u64 {
        let elapsed = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system time should be after the Unix epoch");

        u64::try_from(elapsed.as_millis()).expect("timestamp should fit in u64")
    }

    #[test]
    fn reports_the_current_unix_time_in_milliseconds() {
        let earliest_ms = unix_time_ms();

        let reported_ms = SystemClock.now_ms();

        let latest_ms = unix_time_ms();
        assert!((earliest_ms..=latest_ms).contains(&reported_ms));
    }

    #[test]
    fn drives_a_store() {
        let mut store = KvStore::new(SystemClock);
        let options = SetOptions {
            ttl_ms: Some(3_600_000),
            ..SetOptions::default()
        };

        store.set("key", b"value".to_vec(), options).unwrap();

        assert!(store.get("key").unwrap().is_some());
    }
}

mod error_display {
    use std::collections::HashSet;
    use std::error::Error;

    use super::*;

    #[test]
    fn key_errors_name_the_key() {
        for error in [already_exists("user:1"), not_found("user:1")] {
            let message = error.to_string();

            assert!(message.contains("user:1"), "message: {message}");
        }
    }

    #[test]
    fn version_mismatch_names_the_key_and_both_versions() {
        let message = version_mismatch("user:x", 41, Some(73)).to_string();

        for detail in ["user:x", "41", "73"] {
            assert!(message.contains(detail), "message: {message}");
        }
    }

    #[test]
    fn version_mismatch_on_an_absent_key_hides_the_option_type() {
        let message = version_mismatch("user:x", 41, None).to_string();

        assert!(message.contains("user:x"), "message: {message}");
        assert!(message.contains("41"), "message: {message}");
        assert!(!message.contains("None"), "message: {message}");
    }

    #[test]
    fn every_variant_has_a_distinct_message() {
        let errors = [
            StoreError::EmptyKey,
            StoreError::NoActiveTransaction,
            version_mismatch("key", 1, Some(2)),
            already_exists("key"),
            not_found("key"),
        ];

        let messages: HashSet<String> = errors.iter().map(ToString::to_string).collect();

        assert_eq!(messages.len(), errors.len());
        assert!(!messages.contains(""));
    }

    #[test]
    fn store_error_is_a_standard_error() {
        let error: Box<dyn Error> = Box::new(StoreError::EmptyKey);

        assert_eq!(error.to_string(), StoreError::EmptyKey.to_string());
    }
}
