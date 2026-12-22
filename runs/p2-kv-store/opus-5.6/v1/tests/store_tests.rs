use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

const START_MS: u64 = 1_000;

fn new_store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(START_MS))
}

fn put(store: &mut KvStore<ManualClock>, key: &str, text: &str) -> EntryMeta {
    store
        .set(key, text.as_bytes().to_vec(), SetOptions::default())
        .unwrap()
}

fn put_with_ttl(store: &mut KvStore<ManualClock>, key: &str, text: &str, ttl_ms: u64) -> EntryMeta {
    let options = SetOptions {
        ttl_ms: Some(ttl_ms),
        ..SetOptions::default()
    };
    store.set(key, text.as_bytes().to_vec(), options).unwrap()
}

fn read_text(store: &KvStore<ManualClock>, key: &str) -> Option<String> {
    let entry = store.get(key).unwrap()?;
    Some(String::from_utf8(entry.value).unwrap())
}

fn read_version(store: &KvStore<ManualClock>, key: &str) -> Option<u64> {
    store.get(key).unwrap().map(|entry| entry.meta.version)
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

        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("missing"), Ok(None));
    }

    #[test]
    fn set_then_get_returns_the_full_entry() {
        let mut store = new_store();

        let meta = put(&mut store, "a", "one");

        let expected_meta = EntryMeta {
            version: 1,
            expires_at_ms: None,
        };
        assert_eq!(meta, expected_meta);
        assert_eq!(
            store.get("a"),
            Ok(Some(Entry {
                key: "a".to_owned(),
                value: b"one".to_vec(),
                meta: expected_meta,
            }))
        );
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
    }

    #[test]
    fn overwrite_increments_only_that_keys_version() {
        let mut store = new_store();
        put(&mut store, "a", "one");
        put(&mut store, "b", "other");

        assert_eq!(put(&mut store, "a", "two").version, 2);
        assert_eq!(put(&mut store, "a", "three").version, 3);

        assert_eq!(read_text(&store, "a").as_deref(), Some("three"));
        assert_eq!(read_version(&store, "b"), Some(1));
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn delete_reports_whether_a_key_was_removed() {
        let mut store = new_store();
        put(&mut store, "a", "one");

        assert_eq!(store.delete("a"), Ok(true));
        assert_eq!(store.delete("a"), Ok(false));

        assert_eq!(store.get("a"), Ok(None));
        assert!(store.is_empty());
    }

    #[test]
    fn recreating_a_deleted_key_resets_its_version() {
        let mut store = new_store();
        put(&mut store, "a", "one");
        put(&mut store, "a", "two");
        store.delete("a").unwrap();

        assert_eq!(put(&mut store, "a", "three").version, 1);
    }

    #[test]
    fn empty_key_is_rejected() {
        let mut store = new_store();
        let failing_options = SetOptions {
            only_if_present: true,
            expected_version: Some(9),
            ..SetOptions::default()
        };

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set("", vec![1], failing_options),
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
    fn entry_expires_exactly_at_its_deadline() {
        let mut store = new_store();
        let meta = put_with_ttl(&mut store, "a", "one", 100);
        assert_eq!(meta.expires_at_ms, Some(START_MS + 100));

        store.clock().advance(99);
        assert_eq!(read_text(&store, "a").as_deref(), Some("one"));
        assert_eq!(store.len(), 1);

        store.clock().advance(1);
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("a"), Ok(false));
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "a", "one", 0);

        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, Some(START_MS));
        assert_eq!(store.get("a"), Ok(None));
    }

    #[test]
    fn huge_ttl_saturates() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "a", "one", u64::MAX);

        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert_eq!(read_version(&store, "a"), Some(1));
    }

    #[test]
    fn overwrite_replaces_the_deadline() {
        let mut store = new_store();
        put_with_ttl(&mut store, "a", "one", 10);

        let meta = put(&mut store, "a", "two");
        store.clock().advance(1_000);

        assert_eq!(meta.expires_at_ms, None);
        assert_eq!(read_version(&store, "a"), Some(2));
    }

    #[test]
    fn recreating_an_expired_key_resets_its_version() {
        let mut store = new_store();
        put(&mut store, "a", "one");
        assert_eq!(put_with_ttl(&mut store, "a", "two", 10).version, 2);
        store.clock().advance(10);

        assert_eq!(put(&mut store, "a", "three").version, 1);
    }

    #[test]
    fn purge_removes_only_expired_entries() {
        let mut store = new_store();
        put_with_ttl(&mut store, "short-1", "x", 10);
        put_with_ttl(&mut store, "short-2", "x", 10);
        put_with_ttl(&mut store, "long", "x", 100);
        put(&mut store, "forever", "x");
        assert_eq!(store.purge_expired(), 0);

        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(scan_keys(&store, "", None), ["forever", "long"]);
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

    fn expect_version(expected_version: u64) -> SetOptions {
        SetOptions {
            expected_version: Some(expected_version),
            ..SetOptions::default()
        }
    }

    fn already_exists() -> StoreError {
        StoreError::KeyAlreadyExists {
            key: "a".to_owned(),
        }
    }

    fn not_found() -> StoreError {
        StoreError::KeyNotFound {
            key: "a".to_owned(),
        }
    }

    fn store_with_live_key() -> KvStore<ManualClock> {
        let mut store = new_store();
        put(&mut store, "a", "one");
        store
    }

    fn store_with_expired_key() -> KvStore<ManualClock> {
        let mut store = new_store();
        put_with_ttl(&mut store, "a", "one", 10);
        store.clock().advance(10);
        store
    }

    #[test]
    fn absent_and_expired_keys_behave_the_same() {
        let cases = [
            (only_if_absent(), Ok(1)),
            (only_if_present(), Err(not_found())),
            (expect_version(1), Err(version_mismatch("a", 1, None))),
            (expect_version(0), Err(version_mismatch("a", 0, None))),
        ];

        for (options, expected) in cases {
            for mut store in [new_store(), store_with_expired_key()] {
                let outcome = store.set("a", b"new".to_vec(), options.clone());

                assert_eq!(outcome.map(|meta| meta.version), expected, "{options:?}");
            }
        }
    }

    #[test]
    fn live_key_is_checked_against_each_condition() {
        let cases = [
            (only_if_absent(), Err(already_exists())),
            (only_if_present(), Ok(2)),
            (expect_version(1), Ok(2)),
            (expect_version(7), Err(version_mismatch("a", 7, Some(1)))),
        ];

        for (options, expected) in cases {
            let mut store = store_with_live_key();

            let outcome = store.set("a", b"new".to_vec(), options.clone());

            assert_eq!(outcome.map(|meta| meta.version), expected, "{options:?}");
        }
    }

    #[test]
    fn contradictory_presence_conditions_always_fail() {
        let options = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            ..SetOptions::default()
        };

        let live_outcome = store_with_live_key().set("a", vec![], options.clone());
        let absent_outcome = new_store().set("a", vec![], options);

        assert_eq!(live_outcome, Err(already_exists()));
        assert_eq!(absent_outcome, Err(not_found()));
    }

    #[test]
    fn presence_conditions_are_checked_before_the_version() {
        let absent_and_version = SetOptions {
            expected_version: Some(7),
            ..only_if_absent()
        };
        let present_and_version = SetOptions {
            expected_version: Some(7),
            ..only_if_present()
        };

        assert_eq!(
            store_with_live_key().set("a", vec![], absent_and_version.clone()),
            Err(already_exists())
        );
        assert_eq!(
            new_store().set("a", vec![], absent_and_version),
            Err(version_mismatch("a", 7, None))
        );
        assert_eq!(
            new_store().set("a", vec![], present_and_version.clone()),
            Err(not_found())
        );
        assert_eq!(
            store_with_live_key().set("a", vec![], present_and_version),
            Err(version_mismatch("a", 7, Some(1)))
        );
    }

    #[test]
    fn failed_set_leaves_the_entry_unchanged() {
        let mut store = store_with_live_key();
        let entry_before = store.get("a");
        let options = SetOptions {
            ttl_ms: Some(0),
            ..expect_version(7)
        };

        assert!(store.set("a", b"new".to_vec(), options).is_err());

        assert_eq!(store.get("a"), entry_before);
    }

    #[test]
    fn conditions_see_uncommitted_changes() {
        let mut store = store_with_live_key();
        store.begin();
        put(&mut store, "a", "two");

        assert_eq!(
            store.set("a", vec![], expect_version(1)),
            Err(version_mismatch("a", 1, Some(2)))
        );

        store.delete("a").unwrap();
        let meta = store.set("a", vec![], only_if_absent()).unwrap();
        assert_eq!(meta.version, 1);
    }
}

mod delete_if_version {
    use super::*;

    #[test]
    fn matching_version_deletes_the_key() {
        let mut store = new_store();
        put(&mut store, "a", "one");
        put(&mut store, "a", "two");

        assert_eq!(store.delete_if_version("a", 2), Ok(true));
        assert_eq!(store.get("a"), Ok(None));
    }

    #[test]
    fn mismatched_version_keeps_the_key() {
        let mut store = new_store();
        put(&mut store, "a", "one");

        assert_eq!(
            store.delete_if_version("a", 2),
            Err(version_mismatch("a", 2, Some(1)))
        );
        assert_eq!(read_text(&store, "a").as_deref(), Some("one"));
    }

    #[test]
    fn absent_key_is_a_mismatch() {
        let mut store = new_store();

        assert_eq!(
            store.delete_if_version("a", 1),
            Err(version_mismatch("a", 1, None))
        );
    }

    #[test]
    fn expired_key_is_a_mismatch() {
        let mut store = new_store();
        put_with_ttl(&mut store, "a", "one", 10);
        store.clock().advance(10);

        assert_eq!(
            store.delete_if_version("a", 1),
            Err(version_mismatch("a", 1, None))
        );
    }

    #[test]
    fn delete_in_a_transaction_can_be_rolled_back() {
        let mut store = new_store();
        put(&mut store, "a", "one");
        store.begin();

        assert_eq!(store.delete_if_version("a", 1), Ok(true));
        assert_eq!(store.get("a"), Ok(None));

        store.rollback().unwrap();
        assert_eq!(read_text(&store, "a").as_deref(), Some("one"));
    }
}

mod scan_prefix {
    use super::*;

    fn store_with_users() -> KvStore<ManualClock> {
        let mut store = new_store();
        for key in ["user:2", "zebra", "user:10", "user", "user:1", "apple"] {
            put(&mut store, key, key);
        }
        store
    }

    #[test]
    fn empty_prefix_returns_every_key_in_order() {
        let store = store_with_users();

        assert_eq!(
            scan_keys(&store, "", None),
            ["apple", "user", "user:1", "user:10", "user:2", "zebra"]
        );
    }

    #[test]
    fn prefix_returns_only_matching_keys() {
        let store = store_with_users();

        assert_eq!(
            scan_keys(&store, "user:", None),
            ["user:1", "user:10", "user:2"]
        );
        assert!(scan_keys(&store, "user:3", None).is_empty());
    }

    #[test]
    fn non_ascii_prefix_matches() {
        let mut store = new_store();
        put(&mut store, "é1", "x");
        put(&mut store, "e1", "x");

        assert_eq!(scan_keys(&store, "é", None), ["é1"]);
    }

    #[test]
    fn limit_caps_the_result() {
        let store = store_with_users();

        assert!(scan_keys(&store, "user:", Some(0)).is_empty());
        assert_eq!(scan_keys(&store, "user:", Some(2)), ["user:1", "user:10"]);
        assert_eq!(scan_keys(&store, "user:", Some(99)).len(), 3);
    }

    #[test]
    fn hidden_keys_do_not_use_up_the_limit() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k1", "x", 10);
        for key in ["k2", "k3", "k4"] {
            put(&mut store, key, "x");
        }
        store.clock().advance(10);
        store.begin();
        store.delete("k2").unwrap();

        assert_eq!(scan_keys(&store, "k", Some(2)), ["k3", "k4"]);
    }

    #[test]
    fn transaction_changes_are_merged_without_duplicates() {
        let mut store = store_with_users();
        store.begin();
        put(&mut store, "user:1", "updated");
        put(&mut store, "user:15", "inserted");
        store.begin();
        store.delete("user:2").unwrap();
        put(&mut store, "user:1", "updated again");

        let entries = store.scan_prefix("user:", None);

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
                ("user:1", b"updated again".as_slice(), 3),
                ("user:10", b"user:10".as_slice(), 1),
                ("user:15", b"inserted".as_slice(), 1),
            ]
        );
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_require_a_transaction() {
        let mut store = new_store();

        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));

        store.begin();
        store.commit().unwrap();
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn depth_tracks_active_transactions() {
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
    fn transaction_reads_its_own_changes() {
        let mut store = new_store();
        put(&mut store, "a", "one");
        put(&mut store, "b", "one");
        store.begin();

        assert_eq!(put(&mut store, "a", "two").version, 2);
        assert_eq!(store.delete("b"), Ok(true));
        put(&mut store, "c", "new");

        assert_eq!(read_text(&store, "a").as_deref(), Some("two"));
        assert_eq!(store.get("b"), Ok(None));
        assert_eq!(store.delete("b"), Ok(false));
        assert_eq!(scan_keys(&store, "", None), ["a", "c"]);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn commit_applies_writes_and_deletes_to_the_base() {
        let mut store = new_store();
        put(&mut store, "a", "one");
        put(&mut store, "b", "one");
        store.begin();
        put(&mut store, "a", "two");
        store.delete("b").unwrap();

        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(read_version(&store, "a"), Some(2));
        assert_eq!(scan_keys(&store, "", None), ["a"]);
    }

    #[test]
    fn rollback_restores_the_base_view() {
        let mut store = new_store();
        put(&mut store, "a", "one");
        put(&mut store, "b", "one");
        let entries_before = store.scan_prefix("", None);
        store.begin();
        put(&mut store, "a", "two");
        store.delete("b").unwrap();
        put(&mut store, "c", "new");

        store.rollback().unwrap();

        assert_eq!(store.scan_prefix("", None), entries_before);
    }

    #[test]
    fn deleting_everything_makes_the_view_empty() {
        let mut store = new_store();
        put(&mut store, "a", "one");
        store.begin();
        store.delete("a").unwrap();

        assert!(store.is_empty());

        store.rollback().unwrap();
        assert!(!store.is_empty());
    }

    #[test]
    fn inner_commit_is_discarded_by_outer_rollback() {
        let mut store = new_store();
        put(&mut store, "a", "base");
        store.begin();
        store.begin();
        put(&mut store, "a", "inner");
        put(&mut store, "b", "inner");

        store.commit().unwrap();
        assert_eq!(read_text(&store, "a").as_deref(), Some("inner"));

        store.rollback().unwrap();
        assert_eq!(read_text(&store, "a").as_deref(), Some("base"));
        assert_eq!(store.get("b"), Ok(None));
    }

    #[test]
    fn inner_rollback_keeps_outer_changes() {
        let mut store = new_store();
        put(&mut store, "a", "base");
        store.begin();
        put(&mut store, "a", "outer");
        store.begin();
        store.delete("a").unwrap();
        put(&mut store, "b", "inner");

        store.rollback().unwrap();
        assert_eq!(read_text(&store, "a").as_deref(), Some("outer"));

        store.commit().unwrap();
        assert_eq!(read_version(&store, "a"), Some(2));
        assert_eq!(scan_keys(&store, "", None), ["a"]);
    }

    #[test]
    fn inner_delete_survives_every_commit() {
        let mut store = new_store();
        put(&mut store, "a", "base");
        store.begin();
        put(&mut store, "a", "outer");
        store.begin();
        store.delete("a").unwrap();

        store.commit().unwrap();
        assert_eq!(store.get("a"), Ok(None));

        store.commit().unwrap();
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(put(&mut store, "a", "new").version, 1);
    }

    #[test]
    fn three_levels_commit_into_the_base() {
        let mut store = new_store();
        put(&mut store, "shared", "base");
        for level in ["one", "two", "three"] {
            store.begin();
            put(&mut store, "shared", level);
            put(&mut store, level, level);
        }
        assert_eq!(read_version(&store, "shared"), Some(4));

        for _ in 0..3 {
            store.commit().unwrap();
        }

        assert_eq!(read_text(&store, "shared").as_deref(), Some("three"));
        assert_eq!(read_version(&store, "shared"), Some(4));
        assert_eq!(
            scan_keys(&store, "", None),
            ["one", "shared", "three", "two"]
        );
    }

    #[test]
    fn three_levels_with_a_middle_rollback() {
        let mut store = new_store();
        store.begin();
        put(&mut store, "one", "x");
        store.begin();
        put(&mut store, "two", "x");
        store.begin();
        store.delete("one").unwrap();
        put(&mut store, "three", "x");

        store.commit().unwrap();
        assert_eq!(scan_keys(&store, "", None), ["three", "two"]);

        store.rollback().unwrap();
        store.commit().unwrap();
        assert_eq!(scan_keys(&store, "", None), ["one"]);
    }
}

mod transactional_expiration {
    use super::*;

    /// A live base entry replaced, inside a transaction, by a write that has expired.
    fn store_with_expired_overwrite() -> KvStore<ManualClock> {
        let mut store = new_store();
        put(&mut store, "a", "base");
        store.begin();
        put_with_ttl(&mut store, "a", "short-lived", 10);
        store.clock().advance(10);
        store
    }

    #[test]
    fn expired_write_hides_the_outer_entry() {
        let mut store = store_with_expired_overwrite();

        assert_eq!(store.get("a"), Ok(None));
        assert!(store.is_empty());
        assert!(scan_keys(&store, "", None).is_empty());

        store.commit().unwrap();
        assert_eq!(store.get("a"), Ok(None));
    }

    #[test]
    fn purge_does_not_bring_back_the_outer_entry() {
        let mut store = store_with_expired_overwrite();

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.get("a"), Ok(None));
        assert!(store.is_empty());

        store.commit().unwrap();
        assert_eq!(store.get("a"), Ok(None));
    }

    #[test]
    fn purge_is_undone_by_rollback() {
        let mut store = store_with_expired_overwrite();
        store.purge_expired();

        store.rollback().unwrap();

        assert_eq!(read_text(&store, "a").as_deref(), Some("base"));
    }

    #[test]
    fn purge_only_touches_the_innermost_layer() {
        let mut store = new_store();
        put_with_ttl(&mut store, "base", "x", 10);
        store.begin();
        put_with_ttl(&mut store, "outer", "x", 10);
        store.begin();
        put_with_ttl(&mut store, "inner", "x", 10);
        put(&mut store, "live", "x");
        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 1);
        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
    }
}

mod clocks {
    use super::*;

    #[test]
    fn manual_clock_moves_only_on_request() {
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
    fn system_clock_returns_a_recent_unix_time() {
        const YEAR_2020_MS: u64 = 1_577_836_800_000;

        assert!(SystemClock.now_ms() > YEAR_2020_MS);
    }

    #[test]
    fn store_works_with_the_system_clock() {
        let mut store = KvStore::new(SystemClock);
        let options = SetOptions {
            ttl_ms: Some(3_600_000),
            ..SetOptions::default()
        };

        store.set("a", b"one".to_vec(), options).unwrap();

        assert_eq!(store.len(), 1);
    }
}

mod errors {
    use super::*;

    #[test]
    fn display_describes_each_variant() {
        let key = "a".to_owned();
        let cases = [
            (StoreError::EmptyKey, "key must not be empty"),
            (StoreError::NoActiveTransaction, "no active transaction"),
            (
                version_mismatch("a", 2, Some(1)),
                "version mismatch for key \"a\": expected 2, found 1",
            ),
            (
                version_mismatch("a", 2, None),
                "version mismatch for key \"a\": expected 2, but the key does not exist",
            ),
            (
                StoreError::KeyAlreadyExists { key: key.clone() },
                "key \"a\" already exists",
            ),
            (StoreError::KeyNotFound { key }, "key \"a\" not found"),
        ];

        for (error, expected_message) in cases {
            let error: Box<dyn std::error::Error> = Box::new(error);

            assert_eq!(error.to_string(), expected_message);
        }
    }
}
