use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

const START_MS: u64 = 1_000;

fn new_store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(START_MS))
}

fn put(store: &mut KvStore<ManualClock>, key: &str, value: &str) -> EntryMeta {
    store
        .set(key, value.into(), SetOptions::default())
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
        .set(key, value.into(), options)
        .expect("set with ttl should succeed")
}

fn read_text(store: &KvStore<ManualClock>, key: &str) -> Option<String> {
    let entry = store.get(key).expect("key should be valid")?;
    Some(String::from_utf8(entry.value).expect("value should be UTF-8"))
}

fn read_version(store: &KvStore<ManualClock>, key: &str) -> Option<u64> {
    let entry = store.get(key).expect("key should be valid")?;
    Some(entry.meta.version)
}

fn scan_keys(store: &KvStore<ManualClock>, prefix: &str, limit: Option<usize>) -> Vec<String> {
    let entries = store.scan_prefix(prefix, limit);
    entries.into_iter().map(|entry| entry.key).collect()
}

fn version_mismatch(key: &str, expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: key.to_owned(),
        expected,
        actual,
    }
}

mod basic_operations {
    use super::*;

    #[test]
    fn new_store_is_empty() {
        let store = new_store();

        assert_eq!(store.get("missing"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.tx_depth(), 0);
    }

    #[test]
    fn set_returns_meta_and_get_returns_the_full_entry() {
        let mut store = new_store();

        let meta = put(&mut store, "user", "ada");

        let expected_meta = EntryMeta {
            version: 1,
            expires_at_ms: None,
        };
        assert_eq!(meta, expected_meta);
        let expected_entry = Entry {
            key: "user".to_owned(),
            value: b"ada".to_vec(),
            meta: expected_meta,
        };
        assert_eq!(store.get("user"), Ok(Some(expected_entry)));
    }

    #[test]
    fn overwrite_increments_only_that_keys_version() {
        let mut store = new_store();
        put(&mut store, "other", "untouched");

        assert_eq!(put(&mut store, "user", "one").version, 1);
        assert_eq!(put(&mut store, "user", "two").version, 2);
        assert_eq!(put(&mut store, "user", "three").version, 3);

        assert_eq!(read_text(&store, "user").as_deref(), Some("three"));
        assert_eq!(read_version(&store, "other"), Some(1));
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn delete_reports_whether_a_live_key_was_removed() {
        let mut store = new_store();
        put(&mut store, "user", "ada");

        assert_eq!(store.delete("user"), Ok(true));
        assert_eq!(store.delete("user"), Ok(false));

        assert_eq!(store.get("user"), Ok(None));
        assert!(store.is_empty());
    }

    #[test]
    fn recreating_a_deleted_key_resets_its_version() {
        let mut store = new_store();
        put(&mut store, "user", "one");
        put(&mut store, "user", "two");
        store.delete("user").unwrap();

        assert_eq!(put(&mut store, "user", "three").version, 1);
    }

    #[test]
    fn empty_key_is_rejected_before_any_other_check() {
        let mut store = new_store();
        let failing_options = SetOptions {
            only_if_present: true,
            expected_version: Some(9),
            ..SetOptions::default()
        };

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set("", Vec::new(), failing_options),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn entry_disappears_exactly_at_its_expiry_timestamp() {
        let mut store = new_store();
        let meta = put_with_ttl(&mut store, "session", "token", 100);
        assert_eq!(meta.expires_at_ms, Some(START_MS + 100));

        store.clock().advance(99);
        assert_eq!(read_text(&store, "session").as_deref(), Some("token"));
        assert_eq!(store.len(), 1);

        store.clock().advance(1);
        assert_eq!(store.get("session"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("session"), Ok(false));
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "session", "token", 0);

        assert_eq!(meta.expires_at_ms, Some(START_MS));
        assert_eq!(store.get("session"), Ok(None));
    }

    #[test]
    fn expiry_timestamp_saturates() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "session", "token", u64::MAX);

        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn recreating_an_expired_key_resets_its_version() {
        let mut store = new_store();
        put(&mut store, "session", "one");
        put_with_ttl(&mut store, "session", "two", 10);
        store.clock().advance(10);

        assert_eq!(put(&mut store, "session", "three").version, 1);
    }

    #[test]
    fn overwrite_replaces_the_previous_ttl() {
        let mut store = new_store();
        put_with_ttl(&mut store, "session", "one", 10);

        let meta = put(&mut store, "session", "two");
        store.clock().advance(1_000);

        assert_eq!(meta.expires_at_ms, None);
        assert_eq!(read_version(&store, "session"), Some(2));
    }
}

mod purge {
    use super::*;

    #[test]
    fn removes_only_expired_entries_from_the_base_store() {
        let mut store = new_store();
        put_with_ttl(&mut store, "short-a", "x", 10);
        put_with_ttl(&mut store, "short-b", "x", 10);
        put_with_ttl(&mut store, "long", "x", 100);
        put(&mut store, "forever", "x");
        assert_eq!(store.purge_expired(), 0);
        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 2);

        assert_eq!(store.purge_expired(), 0);
        assert_eq!(scan_keys(&store, "", None), ["forever", "long"]);
    }

    #[test]
    fn inside_a_transaction_only_touches_the_innermost_layer() {
        let mut store = new_store();
        put_with_ttl(&mut store, "base", "x", 10);
        store.begin();
        put_with_ttl(&mut store, "outer", "x", 10);
        store.begin();
        put_with_ttl(&mut store, "inner", "x", 10);
        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);

        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
    }

    #[test]
    fn does_not_reveal_the_entry_shadowed_by_an_expired_one() {
        let mut store = new_store();
        put(&mut store, "user", "base");
        store.begin();
        put_with_ttl(&mut store, "user", "temporary", 10);
        store.clock().advance(10);
        assert_eq!(store.get("user"), Ok(None));

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("user"), Ok(None));
        assert!(store.is_empty());

        store.commit().unwrap();
        assert_eq!(store.get("user"), Ok(None));
    }

    #[test]
    fn rollback_after_purge_restores_the_outer_entry() {
        let mut store = new_store();
        put(&mut store, "user", "base");
        store.begin();
        put_with_ttl(&mut store, "user", "temporary", 0);
        store.purge_expired();

        store.rollback().unwrap();

        assert_eq!(read_text(&store, "user").as_deref(), Some("base"));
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

    fn already_exists() -> StoreError {
        StoreError::KeyAlreadyExists {
            key: "user".to_owned(),
        }
    }

    fn not_found() -> StoreError {
        StoreError::KeyNotFound {
            key: "user".to_owned(),
        }
    }

    fn store_with_live_key() -> KvStore<ManualClock> {
        let mut store = new_store();
        put(&mut store, "user", "one");
        put(&mut store, "user", "two");
        store
    }

    fn store_with_expired_key() -> KvStore<ManualClock> {
        let mut store = new_store();
        put_with_ttl(&mut store, "user", "old", 10);
        store.clock().advance(10);
        store
    }

    fn assert_set_succeeds(
        mut store: KvStore<ManualClock>,
        options: SetOptions,
        expected_version: u64,
    ) {
        let meta = store.set("user", b"new".to_vec(), options).unwrap();

        assert_eq!(meta.version, expected_version);
        assert_eq!(read_text(&store, "user").as_deref(), Some("new"));
    }

    fn assert_set_fails_unchanged(
        mut store: KvStore<ManualClock>,
        options: SetOptions,
        expected_error: StoreError,
    ) {
        let entry_before = store.get("user");

        let outcome = store.set("user", b"new".to_vec(), options);

        assert_eq!(outcome, Err(expected_error));
        assert_eq!(store.get("user"), entry_before);
    }

    #[test]
    fn only_if_absent_requires_no_live_key() {
        assert_set_succeeds(new_store(), only_if_absent(), 1);
        assert_set_succeeds(store_with_expired_key(), only_if_absent(), 1);
        assert_set_fails_unchanged(store_with_live_key(), only_if_absent(), already_exists());
    }

    #[test]
    fn only_if_present_requires_a_live_key() {
        assert_set_succeeds(store_with_live_key(), only_if_present(), 3);
        assert_set_fails_unchanged(new_store(), only_if_present(), not_found());
        assert_set_fails_unchanged(store_with_expired_key(), only_if_present(), not_found());
    }

    #[test]
    fn expected_version_requires_a_matching_live_key() {
        assert_set_succeeds(store_with_live_key(), expect_version(2), 3);
        assert_set_fails_unchanged(
            store_with_live_key(),
            expect_version(1),
            version_mismatch("user", 1, Some(2)),
        );
        assert_set_fails_unchanged(
            new_store(),
            expect_version(0),
            version_mismatch("user", 0, None),
        );
        assert_set_fails_unchanged(
            store_with_expired_key(),
            expect_version(1),
            version_mismatch("user", 1, None),
        );
    }

    #[test]
    fn absent_and_present_together_always_fail() {
        let contradictory = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            ..SetOptions::default()
        };

        assert_set_fails_unchanged(
            store_with_live_key(),
            contradictory.clone(),
            already_exists(),
        );
        assert_set_fails_unchanged(new_store(), contradictory, not_found());
    }

    #[test]
    fn presence_checks_run_before_the_version_check() {
        let absent_with_version = SetOptions {
            expected_version: Some(9),
            ..only_if_absent()
        };
        let present_with_version = SetOptions {
            expected_version: Some(9),
            ..only_if_present()
        };

        assert_set_fails_unchanged(
            store_with_live_key(),
            absent_with_version.clone(),
            already_exists(),
        );
        assert_set_fails_unchanged(
            new_store(),
            absent_with_version,
            version_mismatch("user", 9, None),
        );
        assert_set_fails_unchanged(new_store(), present_with_version.clone(), not_found());
        assert_set_fails_unchanged(
            store_with_live_key(),
            present_with_version,
            version_mismatch("user", 9, Some(2)),
        );
    }

    #[test]
    fn conditions_see_uncommitted_changes() {
        let mut store = store_with_live_key();
        store.begin();
        store.delete("user").unwrap();

        let failed = store.set("user", b"new".to_vec(), expect_version(2));
        assert_eq!(failed, Err(version_mismatch("user", 2, None)));

        let created = store.set("user", b"new".to_vec(), only_if_absent());
        assert_eq!(created.unwrap().version, 1);
    }
}

mod delete_if_version {
    use super::*;

    #[test]
    fn deletes_on_matching_version() {
        let mut store = new_store();
        put(&mut store, "user", "one");
        put(&mut store, "user", "two");

        assert_eq!(store.delete_if_version("user", 2), Ok(true));

        assert_eq!(store.get("user"), Ok(None));
    }

    #[test]
    fn keeps_the_key_on_mismatched_version() {
        let mut store = new_store();
        put(&mut store, "user", "one");

        let outcome = store.delete_if_version("user", 2);

        assert_eq!(outcome, Err(version_mismatch("user", 2, Some(1))));
        assert_eq!(read_text(&store, "user").as_deref(), Some("one"));
    }

    #[test]
    fn treats_absent_and_expired_keys_alike() {
        let mut store = new_store();
        put_with_ttl(&mut store, "expired", "x", 0);

        assert_eq!(
            store.delete_if_version("absent", 1),
            Err(version_mismatch("absent", 1, None))
        );
        assert_eq!(
            store.delete_if_version("expired", 1),
            Err(version_mismatch("expired", 1, None))
        );
    }

    #[test]
    fn in_a_transaction_is_undone_by_rollback() {
        let mut store = new_store();
        put(&mut store, "user", "one");
        store.begin();

        assert_eq!(store.delete_if_version("user", 1), Ok(true));
        assert_eq!(store.get("user"), Ok(None));

        store.rollback().unwrap();
        assert_eq!(read_text(&store, "user").as_deref(), Some("one"));
    }
}

mod scan_prefix {
    use super::*;

    fn store_with_keys(keys: &[&str]) -> KvStore<ManualClock> {
        let mut store = new_store();
        for key in keys {
            put(&mut store, key, "x");
        }
        store
    }

    #[test]
    fn returns_matching_keys_in_order() {
        let store = store_with_keys(&["b:1", "a:2", "a", "a:10", "a;", "é"]);

        assert_eq!(scan_keys(&store, "a:", None), ["a:10", "a:2"]);
        assert_eq!(
            scan_keys(&store, "", None),
            ["a", "a:10", "a:2", "a;", "b:1", "é"]
        );
        assert!(scan_keys(&store, "zzz", None).is_empty());
    }

    #[test]
    fn limit_caps_the_number_of_entries() {
        let store = store_with_keys(&["a", "b", "c"]);

        assert!(scan_keys(&store, "", Some(0)).is_empty());
        assert_eq!(scan_keys(&store, "", Some(2)), ["a", "b"]);
        assert_eq!(scan_keys(&store, "", Some(usize::MAX)), ["a", "b", "c"]);
    }

    #[test]
    fn hidden_keys_do_not_count_toward_the_limit() {
        let mut store = store_with_keys(&["b", "c", "d"]);
        put_with_ttl(&mut store, "a", "x", 0);
        store.begin();
        store.delete("b").unwrap();

        assert_eq!(scan_keys(&store, "", Some(2)), ["c", "d"]);
    }

    #[test]
    fn merges_every_transaction_layer_without_duplicates() {
        let mut store = store_with_keys(&["k:1", "k:2", "k:3", "other"]);
        store.begin();
        put(&mut store, "k:0", "outer");
        put(&mut store, "k:2", "outer");
        store.delete("k:3").unwrap();
        store.begin();
        put(&mut store, "k:2", "inner");
        put(&mut store, "k:3", "inner");
        store.delete("k:1").unwrap();

        let entries = store.scan_prefix("k:", None);

        let summaries: Vec<(&str, &[u8], u64)> = entries
            .iter()
            .map(|entry| {
                (
                    entry.key.as_str(),
                    entry.value.as_slice(),
                    entry.meta.version,
                )
            })
            .collect();
        assert_eq!(
            summaries,
            [
                ("k:0", b"outer".as_slice(), 1),
                ("k:2", b"inner".as_slice(), 3),
                ("k:3", b"inner".as_slice(), 1),
            ]
        );
        assert_eq!(store.len(), 4);
    }

    #[test]
    fn expired_inner_entry_hides_the_live_outer_one() {
        let mut store = store_with_keys(&["a", "b"]);
        store.begin();
        put_with_ttl(&mut store, "a", "temporary", 10);
        assert_eq!(scan_keys(&store, "", None), ["a", "b"]);

        store.clock().advance(10);

        assert_eq!(scan_keys(&store, "", None), ["b"]);
        assert_eq!(store.len(), 1);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_require_an_active_transaction() {
        let mut store = new_store();

        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));

        store.begin();
        store.commit().unwrap();
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn depth_tracks_begin_commit_and_rollback() {
        let mut store = new_store();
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
    fn commit_applies_writes_and_deletes_to_the_base_store() {
        let mut store = new_store();
        put(&mut store, "updated", "old");
        put(&mut store, "deleted", "old");
        store.begin();

        // The transaction reads its own changes
        assert_eq!(put(&mut store, "updated", "new").version, 2);
        put(&mut store, "created", "new");
        assert_eq!(store.delete("deleted"), Ok(true));
        assert_eq!(store.delete("deleted"), Ok(false));
        assert_eq!(scan_keys(&store, "", None), ["created", "updated"]);

        store.commit().unwrap();

        assert_eq!(scan_keys(&store, "", None), ["created", "updated"]);
        assert_eq!(read_text(&store, "updated").as_deref(), Some("new"));
        assert_eq!(read_version(&store, "updated"), Some(2));
    }

    #[test]
    fn rollback_restores_the_base_store() {
        let mut store = new_store();
        put(&mut store, "updated", "old");
        put(&mut store, "deleted", "old");
        let entries_before = store.scan_prefix("", None);
        store.begin();
        put(&mut store, "updated", "new");
        put(&mut store, "created", "new");
        store.delete("deleted").unwrap();

        store.rollback().unwrap();

        assert_eq!(store.scan_prefix("", None), entries_before);
    }

    #[test]
    fn inner_commit_is_discarded_by_outer_rollback() {
        let mut store = new_store();
        put(&mut store, "user", "base");
        store.begin();
        store.begin();
        put(&mut store, "user", "inner");
        put(&mut store, "created", "inner");

        store.commit().unwrap();
        assert_eq!(read_text(&store, "user").as_deref(), Some("inner"));
        assert_eq!(store.len(), 2);

        store.rollback().unwrap();
        assert_eq!(read_text(&store, "user").as_deref(), Some("base"));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn inner_rollback_keeps_outer_changes_for_commit() {
        let mut store = new_store();
        store.begin();
        put(&mut store, "user", "outer");
        store.begin();
        store.delete("user").unwrap();
        put(&mut store, "created", "inner");
        assert_eq!(scan_keys(&store, "", None), ["created"]);

        store.rollback().unwrap();
        store.commit().unwrap();

        assert_eq!(scan_keys(&store, "", None), ["user"]);
        assert_eq!(read_text(&store, "user").as_deref(), Some("outer"));
    }

    #[test]
    fn inner_delete_reaches_the_base_store_through_every_commit() {
        let mut store = new_store();
        put(&mut store, "user", "base");
        store.begin();
        put(&mut store, "user", "outer");
        store.begin();
        store.delete("user").unwrap();

        store.commit().unwrap();
        assert_eq!(store.get("user"), Ok(None));

        store.commit().unwrap();
        assert_eq!(store.get("user"), Ok(None));
        assert!(store.is_empty());
    }

    #[test]
    fn three_levels_commit_in_sequence() {
        let mut store = new_store();
        put(&mut store, "counter", "0");
        for level in 1..=3 {
            store.begin();
            put(&mut store, "counter", &level.to_string());
            put(&mut store, &format!("level-{level}"), "x");
        }
        assert_eq!(read_version(&store, "counter"), Some(4));

        for _ in 0..3 {
            store.commit().unwrap();
        }

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(read_text(&store, "counter").as_deref(), Some("3"));
        assert_eq!(read_version(&store, "counter"), Some(4));
        assert_eq!(store.len(), 4);
    }

    #[test]
    fn three_levels_roll_back_one_view_at_a_time() {
        let mut store = new_store();
        put(&mut store, "user", "base");
        store.begin();
        put(&mut store, "user", "one");
        store.begin();
        store.delete("user").unwrap();
        store.begin();
        assert_eq!(put(&mut store, "user", "three").version, 1);

        store.rollback().unwrap();
        assert_eq!(store.get("user"), Ok(None));
        store.rollback().unwrap();
        assert_eq!(read_text(&store, "user").as_deref(), Some("one"));
        store.rollback().unwrap();
        assert_eq!(read_text(&store, "user").as_deref(), Some("base"));
    }

    #[test]
    fn committing_an_expired_entry_replaces_the_base_entry() {
        let mut store = new_store();
        put(&mut store, "user", "base");
        store.begin();
        put_with_ttl(&mut store, "user", "temporary", 10);
        store.clock().advance(10);

        store.commit().unwrap();

        assert_eq!(store.get("user"), Ok(None));
        assert_eq!(store.purge_expired(), 1);
    }
}

mod clocks {
    use super::*;

    #[test]
    fn manual_clock_advances_sets_and_saturates() {
        let clock = ManualClock::new(5);
        assert_eq!(clock.now_ms(), 5);

        clock.advance(10);
        assert_eq!(clock.now_ms(), 15);

        clock.set(3);
        assert_eq!(clock.now_ms(), 3);

        clock.advance(u64::MAX);
        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn system_clock_reports_a_recent_unix_time_and_drives_a_store() {
        let january_2024_ms = 1_704_067_200_000;
        assert!(SystemClock.now_ms() > january_2024_ms);

        let mut store = KvStore::new(SystemClock);
        let options = SetOptions {
            ttl_ms: Some(3_600_000),
            ..SetOptions::default()
        };
        store.set("session", b"token".to_vec(), options).unwrap();
        assert_eq!(store.len(), 1);
    }
}

mod errors {
    use super::*;

    #[test]
    fn display_messages_describe_each_variant() {
        let key = "user".to_owned();
        let cases = [
            (StoreError::EmptyKey, "key must not be empty"),
            (StoreError::NoActiveTransaction, "no active transaction"),
            (
                version_mismatch("user", 1, Some(2)),
                "version mismatch for key \"user\": expected 1, found 2",
            ),
            (
                version_mismatch("user", 1, None),
                "version mismatch for key \"user\": expected 1, but the key does not exist",
            ),
            (
                StoreError::KeyAlreadyExists { key: key.clone() },
                "key \"user\" already exists",
            ),
            (StoreError::KeyNotFound { key }, "key \"user\" not found"),
        ];

        for (store_error, expected_message) in cases {
            let standard_error: &dyn std::error::Error = &store_error;
            assert_eq!(standard_error.to_string(), expected_message);
        }
    }
}
