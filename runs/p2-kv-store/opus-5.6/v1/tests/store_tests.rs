use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

const START_MS: u64 = 1_000;
const TTL_MS: u64 = 100;

fn new_store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(START_MS))
}

fn store_with_keys(keys: &[&str]) -> KvStore<ManualClock> {
    let mut store = new_store();
    for key in keys {
        put(&mut store, key, "base");
    }
    store
}

fn store_with_expired_key(key: &str) -> KvStore<ManualClock> {
    let mut store = new_store();
    put_with_ttl(&mut store, key, "expired", TTL_MS);
    store.clock().advance(TTL_MS);
    store
}

fn put(store: &mut KvStore<ManualClock>, key: &str, text: &str) -> EntryMeta {
    store
        .set(key, text.as_bytes().to_vec(), SetOptions::default())
        .expect("unconditional set should succeed")
}

fn put_with_ttl(
    store: &mut KvStore<ManualClock>,
    key: &str,
    text: &str,
    ttl_ms: u64,
) -> EntryMeta {
    let options = SetOptions {
        ttl_ms: Some(ttl_ms),
        ..SetOptions::default()
    };
    store
        .set(key, text.as_bytes().to_vec(), options)
        .expect("set with a TTL should succeed")
}

fn read_text(store: &KvStore<ManualClock>, key: &str) -> Option<String> {
    let entry = store.get(key).expect("get should accept a non-empty key")?;
    Some(String::from_utf8(entry.value).expect("test values are UTF-8"))
}

fn read_version(store: &KvStore<ManualClock>, key: &str) -> Option<u64> {
    let entry = store.get(key).expect("get should accept a non-empty key")?;
    Some(entry.meta.version)
}

fn scan_keys(store: &KvStore<ManualClock>, prefix: &str, limit: Option<usize>) -> Vec<String> {
    store
        .scan_prefix(prefix, limit)
        .into_iter()
        .map(|entry| entry.key)
        .collect()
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

mod basics {
    use super::*;

    #[test]
    fn get_returns_the_stored_entry() {
        let mut store = new_store();

        let meta = put(&mut store, "color", "red");

        let expected_meta = EntryMeta {
            version: 1,
            expires_at_ms: None,
        };
        let expected_entry = Entry {
            key: "color".to_string(),
            value: b"red".to_vec(),
            meta: expected_meta.clone(),
        };
        assert_eq!(meta, expected_meta);
        assert_eq!(store.get("color"), Ok(Some(expected_entry)));
    }

    #[test]
    fn get_returns_none_for_an_absent_key() {
        let store = new_store();

        assert_eq!(store.get("missing"), Ok(None));
    }

    #[test]
    fn overwriting_replaces_the_value_and_increments_the_version() {
        let mut store = store_with_keys(&["color"]);

        let second = put(&mut store, "color", "green");
        let third = put(&mut store, "color", "blue");

        assert_eq!((second.version, third.version), (2, 3));
        assert_eq!(read_text(&store, "color").as_deref(), Some("blue"));
    }

    #[test]
    fn delete_reports_whether_a_live_key_was_removed() {
        let mut store = store_with_keys(&["color"]);

        assert_eq!(store.delete("color"), Ok(true));
        assert_eq!(store.get("color"), Ok(None));
        assert_eq!(store.delete("color"), Ok(false));
    }

    #[test]
    fn recreating_a_deleted_key_resets_the_version() {
        let mut store = store_with_keys(&["color"]);
        put(&mut store, "color", "green");
        store.delete("color").unwrap();

        let recreated = put(&mut store, "color", "blue");

        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn len_and_is_empty_track_distinct_live_keys() {
        let mut store = new_store();
        assert_eq!((store.len(), store.is_empty()), (0, true));

        put(&mut store, "a", "1");
        put(&mut store, "a", "2");
        put(&mut store, "b", "1");
        assert_eq!((store.len(), store.is_empty()), (2, false));

        store.delete("a").unwrap();
        store.delete("b").unwrap();
        assert_eq!((store.len(), store.is_empty()), (0, true));
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn get_rejects_an_empty_key() {
        let store = new_store();

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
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
        assert!(store.is_empty());
    }

    #[test]
    fn delete_rejects_an_empty_key() {
        let mut store = new_store();

        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
    }

    #[test]
    fn delete_if_version_rejects_an_empty_key() {
        let mut store = new_store();

        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    }
}

mod expiration {
    use super::*;

    #[test]
    fn entry_is_live_until_the_exact_expiry_boundary() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "session", "token", TTL_MS);
        assert_eq!(meta.expires_at_ms, Some(START_MS + TTL_MS));

        store.clock().advance(TTL_MS - 1);
        assert_eq!(read_text(&store, "session").as_deref(), Some("token"));

        store.clock().advance(1);
        assert_eq!(store.get("session"), Ok(None));
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "session", "token", 0);

        assert_eq!(meta.expires_at_ms, Some(START_MS));
        assert_eq!(store.get("session"), Ok(None));
    }

    #[test]
    fn huge_ttl_saturates_the_expiry_timestamp() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "session", "token", u64::MAX - 1);

        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert_eq!(read_text(&store, "session").as_deref(), Some("token"));
    }

    #[test]
    fn overwriting_without_a_ttl_clears_the_expiry() {
        let mut store = new_store();
        put_with_ttl(&mut store, "session", "token", TTL_MS);

        let meta = put(&mut store, "session", "permanent");
        store.clock().advance(TTL_MS);

        assert_eq!(meta.expires_at_ms, None);
        assert_eq!(read_text(&store, "session").as_deref(), Some("permanent"));
    }

    #[test]
    fn recreating_an_expired_key_resets_the_version() {
        let mut store = store_with_keys(&["session"]);
        let expiring = put_with_ttl(&mut store, "session", "token", TTL_MS);
        assert_eq!(expiring.version, 2);
        store.clock().advance(TTL_MS);

        let recreated = put(&mut store, "session", "fresh");

        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn expired_keys_are_not_counted() {
        let store = store_with_expired_key("session");

        assert_eq!((store.len(), store.is_empty()), (0, true));
    }

    #[test]
    fn deleting_an_expired_key_returns_false() {
        let mut store = store_with_expired_key("session");

        assert_eq!(store.delete("session"), Ok(false));
    }

    #[test]
    fn purge_expired_removes_and_counts_only_expired_entries() {
        let mut store = store_with_keys(&["permanent"]);
        put_with_ttl(&mut store, "short-a", "1", TTL_MS);
        put_with_ttl(&mut store, "short-b", "1", TTL_MS);
        put_with_ttl(&mut store, "long", "1", TTL_MS + 1);
        store.clock().advance(TTL_MS);

        assert_eq!(store.purge_expired(), 2);

        assert_eq!(store.purge_expired(), 0);
        assert_eq!(scan_keys(&store, "", None), ["long", "permanent"]);
    }
}

mod conditional_set {
    use super::*;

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

    fn expect_version(version: u64) -> SetOptions {
        SetOptions {
            expected_version: Some(version),
            ..SetOptions::default()
        }
    }

    fn set_conditionally(
        store: &mut KvStore<ManualClock>,
        options: SetOptions,
    ) -> Result<u64, StoreError> {
        let meta = store.set("key", b"updated".to_vec(), options)?;
        Ok(meta.version)
    }

    #[test]
    fn conditions_on_an_absent_key() {
        let cases = [
            (only_if_absent(), Ok(1)),
            (only_if_present(), Err(not_found("key"))),
            (expect_version(1), Err(version_mismatch("key", 1, None))),
        ];

        for (options, expected) in cases {
            let mut store = new_store();
            let result = set_conditionally(&mut store, options.clone());
            assert_eq!(result, expected, "options: {options:?}");
        }
    }

    #[test]
    fn conditions_on_a_live_key() {
        let cases = [
            (only_if_absent(), Err(already_exists("key"))),
            (only_if_present(), Ok(2)),
            (expect_version(1), Ok(2)),
            (expect_version(7), Err(version_mismatch("key", 7, Some(1)))),
        ];

        for (options, expected) in cases {
            let mut store = store_with_keys(&["key"]);
            let result = set_conditionally(&mut store, options.clone());
            assert_eq!(result, expected, "options: {options:?}");
        }
    }

    #[test]
    fn conditions_treat_an_expired_key_as_absent() {
        let cases = [
            (only_if_absent(), Ok(1)),
            (only_if_present(), Err(not_found("key"))),
            (expect_version(1), Err(version_mismatch("key", 1, None))),
        ];

        for (options, expected) in cases {
            let mut store = store_with_expired_key("key");
            let result = set_conditionally(&mut store, options.clone());
            assert_eq!(result, expected, "options: {options:?}");
        }
    }

    #[test]
    fn absent_and_present_conditions_together_always_fail() {
        let contradictory = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            ..SetOptions::default()
        };

        let on_live_key =
            set_conditionally(&mut store_with_keys(&["key"]), contradictory.clone());
        let on_absent_key = set_conditionally(&mut new_store(), contradictory);

        assert_eq!(on_live_key, Err(already_exists("key")));
        assert_eq!(on_absent_key, Err(not_found("key")));
    }

    #[test]
    fn presence_conditions_are_checked_before_the_expected_version() {
        let absent_with_version = SetOptions {
            only_if_absent: true,
            ..expect_version(7)
        };
        let present_with_version = SetOptions {
            only_if_present: true,
            ..expect_version(7)
        };

        let on_live_key = set_conditionally(&mut store_with_keys(&["key"]), absent_with_version);
        let on_absent_key = set_conditionally(&mut new_store(), present_with_version);

        assert_eq!(on_live_key, Err(already_exists("key")));
        assert_eq!(on_absent_key, Err(not_found("key")));
    }

    #[test]
    fn failed_set_leaves_the_state_unchanged() {
        let mut store = new_store();
        put_with_ttl(&mut store, "key", "original", TTL_MS);
        let entries_before = store.scan_prefix("", None);

        set_conditionally(&mut store, only_if_absent()).unwrap_err();
        set_conditionally(&mut store, expect_version(7)).unwrap_err();
        store
            .set("other", b"value".to_vec(), only_if_present())
            .unwrap_err();

        assert_eq!(store.scan_prefix("", None), entries_before);
    }
}

mod delete_if_version {
    use super::*;

    #[test]
    fn matching_version_deletes_the_key() {
        let mut store = store_with_keys(&["key"]);
        put(&mut store, "key", "second");

        assert_eq!(store.delete_if_version("key", 2), Ok(true));

        assert_eq!(store.get("key"), Ok(None));
    }

    #[test]
    fn mismatched_version_keeps_the_key() {
        let mut store = store_with_keys(&["key"]);

        let result = store.delete_if_version("key", 2);

        assert_eq!(result, Err(version_mismatch("key", 2, Some(1))));
        assert_eq!(read_text(&store, "key").as_deref(), Some("base"));
    }

    #[test]
    fn absent_key_reports_no_actual_version() {
        let mut store = new_store();

        let result = store.delete_if_version("key", 1);

        assert_eq!(result, Err(version_mismatch("key", 1, None)));
    }

    #[test]
    fn expired_key_reports_no_actual_version() {
        let mut store = store_with_expired_key("key");

        let result = store.delete_if_version("key", 1);

        assert_eq!(result, Err(version_mismatch("key", 1, None)));
    }
}

mod scan_prefix {
    use super::*;

    #[test]
    fn empty_prefix_returns_all_keys_in_lexicographic_order() {
        let store = store_with_keys(&["b", "a10", "é", "a2", "B"]);

        assert_eq!(scan_keys(&store, "", None), ["B", "a10", "a2", "b", "é"]);
    }

    #[test]
    fn specific_prefix_returns_only_matching_keys() {
        let store = store_with_keys(&["use", "user", "user:1", "user:2", "user;", "zebra"]);

        assert_eq!(scan_keys(&store, "user:", None), ["user:1", "user:2"]);
    }

    #[test]
    fn limit_caps_the_number_of_entries() {
        let store = store_with_keys(&["a", "b", "c"]);

        assert!(scan_keys(&store, "", Some(0)).is_empty());
        assert_eq!(scan_keys(&store, "", Some(2)), ["a", "b"]);
        assert_eq!(scan_keys(&store, "", Some(10)), ["a", "b", "c"]);
    }

    #[test]
    fn expired_keys_are_excluded_and_do_not_consume_the_limit() {
        let mut store = store_with_keys(&["b", "c"]);
        put_with_ttl(&mut store, "a", "expiring", TTL_MS);
        store.clock().advance(TTL_MS);

        assert_eq!(scan_keys(&store, "", Some(2)), ["b", "c"]);
    }

    #[test]
    fn uncommitted_changes_are_merged_without_duplicates() {
        let mut store = store_with_keys(&["k1", "k2", "k4"]);
        store.begin();
        store.delete("k1").unwrap();
        put(&mut store, "k2", "updated");
        put(&mut store, "k3", "inserted");

        let entries = store.scan_prefix("k", Some(3));

        let summaries: Vec<(&str, &[u8], u64)> = entries
            .iter()
            .map(|entry| (entry.key.as_str(), entry.value.as_slice(), entry.meta.version))
            .collect();
        let expected: [(&str, &[u8], u64); 3] = [
            ("k2", b"updated", 2),
            ("k3", b"inserted", 1),
            ("k4", b"base", 1),
        ];
        assert_eq!(summaries, expected);
    }
}

mod transactions {
    use super::*;

    mod without_active_transaction {
        use super::*;

        #[test]
        fn commit_fails() {
            let mut store = new_store();

            assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        }

        #[test]
        fn rollback_fails() {
            let mut store = new_store();

            assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        }
    }

    mod single_level {
        use super::*;

        #[test]
        fn reads_see_uncommitted_writes_and_deletes() {
            let mut store = store_with_keys(&["deleted", "updated"]);

            store.begin();
            store.delete("deleted").unwrap();
            put(&mut store, "updated", "tx");
            put(&mut store, "inserted-a", "tx");
            put(&mut store, "inserted-b", "tx");

            assert_eq!(store.get("deleted"), Ok(None));
            assert_eq!(read_text(&store, "updated").as_deref(), Some("tx"));
            assert_eq!(read_text(&store, "inserted-a").as_deref(), Some("tx"));
            assert_eq!(store.len(), 3);
        }

        #[test]
        fn deleting_every_outer_key_makes_the_view_empty() {
            let mut store = store_with_keys(&["key"]);

            store.begin();

            assert_eq!(store.delete("key"), Ok(true));
            assert_eq!(store.delete("key"), Ok(false));
            assert!(store.is_empty());
        }

        #[test]
        fn commit_applies_writes_and_deletes_to_the_base_store() {
            let mut store = store_with_keys(&["deleted", "updated"]);
            store.begin();
            store.delete("deleted").unwrap();
            put(&mut store, "updated", "tx");
            put(&mut store, "inserted", "tx");

            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(scan_keys(&store, "", None), ["inserted", "updated"]);
            assert_eq!(read_text(&store, "updated").as_deref(), Some("tx"));
        }

        #[test]
        fn rollback_restores_the_base_store() {
            let mut store = store_with_keys(&["deleted", "updated"]);
            let entries_before = store.scan_prefix("", None);
            store.begin();
            store.delete("deleted").unwrap();
            put(&mut store, "updated", "tx");
            put(&mut store, "inserted", "tx");

            store.rollback().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(store.scan_prefix("", None), entries_before);
        }
    }

    mod nested {
        use super::*;

        #[test]
        fn tx_depth_tracks_begin_commit_and_rollback() {
            let mut store = new_store();
            assert_eq!(store.tx_depth(), 0);

            store.begin();
            store.begin();
            store.begin();
            assert_eq!(store.tx_depth(), 3);

            store.commit().unwrap();
            assert_eq!(store.tx_depth(), 2);

            store.rollback().unwrap();
            assert_eq!(store.tx_depth(), 1);
        }

        #[test]
        fn reads_resolve_from_the_innermost_layer_outward() {
            let mut store = store_with_keys(&["base", "outer", "middle", "inner"]);

            store.begin();
            put(&mut store, "outer", "depth 1");
            put(&mut store, "middle", "depth 1");
            store.begin();
            put(&mut store, "middle", "depth 2");
            store.begin();
            put(&mut store, "inner", "depth 3");

            assert_eq!(read_text(&store, "base").as_deref(), Some("base"));
            assert_eq!(read_text(&store, "outer").as_deref(), Some("depth 1"));
            assert_eq!(read_text(&store, "middle").as_deref(), Some("depth 2"));
            assert_eq!(read_text(&store, "inner").as_deref(), Some("depth 3"));
        }

        #[test]
        fn delete_in_a_middle_layer_shadows_the_base_until_rewritten() {
            let mut store = store_with_keys(&["key"]);
            store.begin();
            store.begin();
            store.delete("key").unwrap();
            store.begin();
            assert_eq!(store.get("key"), Ok(None));

            put(&mut store, "key", "rewritten");
            assert_eq!(read_text(&store, "key").as_deref(), Some("rewritten"));

            store.rollback().unwrap();
            assert_eq!(store.get("key"), Ok(None));

            store.rollback().unwrap();
            assert_eq!(read_text(&store, "key").as_deref(), Some("base"));
        }

        #[test]
        fn inner_commit_is_discarded_by_outer_rollback() {
            let mut store = store_with_keys(&["deleted", "updated"]);
            let entries_before = store.scan_prefix("", None);
            store.begin();
            store.begin();
            store.delete("deleted").unwrap();
            put(&mut store, "updated", "inner");

            store.commit().unwrap();
            assert_eq!(scan_keys(&store, "", None), ["updated"]);
            assert_eq!(read_text(&store, "updated").as_deref(), Some("inner"));

            store.rollback().unwrap();
            assert_eq!(store.scan_prefix("", None), entries_before);
        }

        #[test]
        fn inner_rollback_keeps_outer_changes_for_commit() {
            let mut store = store_with_keys(&["key"]);
            store.begin();
            put(&mut store, "key", "outer");
            store.begin();
            store.delete("key").unwrap();
            put(&mut store, "inner-only", "inner");

            store.rollback().unwrap();
            store.commit().unwrap();

            assert_eq!(scan_keys(&store, "", None), ["key"]);
            assert_eq!(read_text(&store, "key").as_deref(), Some("outer"));
        }

        #[test]
        fn committing_three_levels_applies_every_layer() {
            let mut store = store_with_keys(&["deleted", "key"]);
            store.begin();
            put(&mut store, "key", "depth 1");
            put(&mut store, "outer-only", "depth 1");
            store.begin();
            store.delete("deleted").unwrap();
            store.begin();
            put(&mut store, "key", "depth 3");

            store.commit().unwrap();
            store.commit().unwrap();
            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(scan_keys(&store, "", None), ["key", "outer-only"]);
            assert_eq!(read_text(&store, "key").as_deref(), Some("depth 3"));
        }
    }

    mod versions {
        use super::*;

        #[test]
        fn overwrites_continue_from_the_outer_version() {
            let mut store = store_with_keys(&["key"]);

            store.begin();
            assert_eq!(put(&mut store, "key", "outer").version, 2);
            store.begin();
            assert_eq!(put(&mut store, "key", "inner").version, 3);

            store.commit().unwrap();
            store.commit().unwrap();
            assert_eq!(read_version(&store, "key"), Some(3));
        }

        #[test]
        fn recreating_after_a_transactional_delete_resets_the_version() {
            let mut store = store_with_keys(&["key"]);
            put(&mut store, "key", "second");
            store.begin();
            store.delete("key").unwrap();

            let recreated = put(&mut store, "key", "recreated");

            assert_eq!(recreated.version, 1);
        }
    }

    mod expiration {
        use super::*;

        fn store_with_expired_inner_entry() -> KvStore<ManualClock> {
            let mut store = store_with_keys(&["key"]);
            store.begin();
            put_with_ttl(&mut store, "key", "inner", TTL_MS);
            store.clock().advance(TTL_MS);
            store
        }

        #[test]
        fn expired_inner_entry_shadows_a_live_outer_entry() {
            let store = store_with_expired_inner_entry();

            assert_eq!(store.get("key"), Ok(None));
            assert!(store.scan_prefix("", None).is_empty());
            assert_eq!(store.len(), 0);
        }

        #[test]
        fn purge_does_not_resurrect_the_outer_entry_even_after_commit() {
            let mut store = store_with_expired_inner_entry();

            assert_eq!(store.purge_expired(), 1);
            assert_eq!(store.purge_expired(), 0);
            assert_eq!(store.get("key"), Ok(None));

            store.commit().unwrap();
            assert_eq!(store.get("key"), Ok(None));
        }

        #[test]
        fn rollback_after_purge_restores_the_outer_entry() {
            let mut store = store_with_expired_inner_entry();
            store.purge_expired();

            store.rollback().unwrap();

            assert_eq!(read_text(&store, "key").as_deref(), Some("base"));
        }

        #[test]
        fn purge_counts_only_the_innermost_layer() {
            let mut store = new_store();
            put_with_ttl(&mut store, "base", "1", TTL_MS);
            store.begin();
            put_with_ttl(&mut store, "outer-a", "1", TTL_MS);
            put_with_ttl(&mut store, "outer-b", "1", TTL_MS);
            store.begin();
            put_with_ttl(&mut store, "inner", "1", TTL_MS);
            store.clock().advance(TTL_MS);

            assert_eq!(store.purge_expired(), 1);

            store.rollback().unwrap();
            assert_eq!(store.purge_expired(), 2);

            store.rollback().unwrap();
            assert_eq!(store.purge_expired(), 1);
        }
    }
}

mod clocks {
    use super::*;

    #[test]
    fn manual_clock_advances_and_can_be_set_directly() {
        let clock = ManualClock::new(START_MS);
        assert_eq!(clock.now_ms(), START_MS);

        clock.advance(50);
        assert_eq!(clock.now_ms(), START_MS + 50);

        clock.set(5);
        assert_eq!(clock.now_ms(), 5);
    }

    #[test]
    fn manual_clock_advance_saturates() {
        let clock = ManualClock::new(u64::MAX - 1);

        clock.advance(10);

        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn system_clock_reports_current_unix_time_in_milliseconds() {
        const JAN_1_2020_MS: u64 = 1_577_836_800_000;
        const JAN_1_2200_MS: u64 = 7_258_118_400_000;

        let now_ms = SystemClock.now_ms();

        assert!((JAN_1_2020_MS..JAN_1_2200_MS).contains(&now_ms));
    }
}

mod errors {
    use super::*;

    #[test]
    fn display_includes_the_details_of_each_variant() {
        let cases: [(StoreError, &[&str]); 6] = [
            (StoreError::EmptyKey, &["key", "empty"]),
            (StoreError::NoActiveTransaction, &["transaction"]),
            (version_mismatch("user:1", 42, Some(77)), &["user:1", "42", "77"]),
            (version_mismatch("user:1", 42, None), &["user:1", "42"]),
            (already_exists("user:1"), &["user:1", "exists"]),
            (not_found("user:1"), &["user:1", "not found"]),
        ];

        for (error, expected_fragments) in cases {
            let message = error.to_string().to_lowercase();
            for fragment in expected_fragments {
                assert!(
                    message.contains(fragment),
                    "{message:?} should contain {fragment:?}"
                );
            }
        }
    }

    #[test]
    fn store_error_is_a_standard_error() {
        let error: Box<dyn std::error::Error> = Box::new(StoreError::EmptyKey);

        assert_eq!(error.to_string(), StoreError::EmptyKey.to_string());
    }
}
