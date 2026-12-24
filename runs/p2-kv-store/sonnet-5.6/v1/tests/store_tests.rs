use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

type Store = KvStore<ManualClock>;

fn new_store() -> Store {
    KvStore::new(ManualClock::new(1_000))
}

fn put(store: &mut Store, key: &str, value: &str) -> EntryMeta {
    store
        .set(key, value.into(), SetOptions::default())
        .expect("set should succeed")
}

fn put_with_ttl(store: &mut Store, key: &str, value: &str, ttl_ms: u64) -> EntryMeta {
    let options = SetOptions {
        ttl_ms: Some(ttl_ms),
        ..SetOptions::default()
    };

    store
        .set(key, value.into(), options)
        .expect("set with ttl should succeed")
}

fn read_value(store: &Store, key: &str) -> Option<String> {
    let entry = store.get(key).expect("get should succeed");

    entry.map(|found| String::from_utf8(found.value).expect("utf-8 value"))
}

fn scan_keys(store: &Store, prefix: &str, limit: Option<usize>) -> Vec<String> {
    let entries: Vec<Entry> = store.scan_prefix(prefix, limit);

    entries.into_iter().map(|entry| entry.key).collect()
}

fn mismatch(key: &str, expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: key.to_string(),
        expected,
        actual,
    }
}

mod basics {
    use super::*;

    #[test]
    fn get_returns_stored_entry() {
        let mut store = new_store();

        put(&mut store, "a", "1");

        let expected = Entry {
            key: "a".to_string(),
            value: b"1".to_vec(),
            meta: EntryMeta {
                version: 1,
                expires_at_ms: None,
            },
        };
        assert_eq!(store.get("a"), Ok(Some(expected)));
    }

    #[test]
    fn get_returns_none_for_absent_key() {
        let store = new_store();

        assert_eq!(store.get("missing"), Ok(None));
    }

    #[test]
    fn overwrite_increments_version() {
        let mut store = new_store();
        put(&mut store, "a", "1");

        let meta = put(&mut store, "a", "2");

        assert_eq!(meta.version, 2);
        assert_eq!(read_value(&store, "a"), Some("2".to_string()));
    }

    #[test]
    fn delete_reports_whether_a_key_was_removed() {
        let mut store = new_store();
        put(&mut store, "a", "1");

        let first_delete = store.delete("a");
        let second_delete = store.delete("a");

        assert_eq!(first_delete, Ok(true));
        assert_eq!(second_delete, Ok(false));
        assert_eq!(store.get("a"), Ok(None));
    }

    #[test]
    fn set_after_delete_restarts_at_version_one() {
        let mut store = new_store();
        put(&mut store, "a", "1");
        put(&mut store, "a", "2");
        store.delete("a").expect("delete should succeed");

        let meta = put(&mut store, "a", "3");

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn len_and_is_empty_track_live_keys() {
        let mut store = new_store();
        assert!(store.is_empty());

        put(&mut store, "a", "1");
        put(&mut store, "b", "2");
        put(&mut store, "a", "3");

        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());
    }
}

mod empty_key {
    use super::*;

    #[test]
    fn get_rejects_empty_key() {
        let store = new_store();

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
    }

    #[test]
    fn set_rejects_empty_key_before_checking_conditions() {
        let mut store = new_store();
        let options = SetOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..SetOptions::default()
        };

        let result = store.set("", b"1".to_vec(), options);

        assert_eq!(result, Err(StoreError::EmptyKey));
        assert!(store.is_empty());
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

mod expiration {
    use super::*;

    #[test]
    fn entry_is_live_just_before_expiry() {
        let mut store = new_store();
        let meta = put_with_ttl(&mut store, "a", "1", 100);

        store.clock().advance(99);

        assert_eq!(meta.expires_at_ms, Some(1_100));
        assert_eq!(read_value(&store, "a"), Some("1".to_string()));
    }

    #[test]
    fn entry_is_invisible_at_exact_expiry() {
        let mut store = new_store();
        put_with_ttl(&mut store, "a", "1", 100);

        store.clock().advance(100);

        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.delete("a"), Ok(false));
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "a", "1", 0);

        assert_eq!(meta.expires_at_ms, Some(1_000));
        assert_eq!(store.get("a"), Ok(None));
    }

    #[test]
    fn huge_ttl_saturates() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "a", "1", u64::MAX);

        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
    }

    #[test]
    fn overwrite_without_ttl_clears_expiry() {
        let mut store = new_store();
        put_with_ttl(&mut store, "a", "1", 100);

        let meta = put(&mut store, "a", "2");
        store.clock().advance(500);

        assert_eq!(meta.expires_at_ms, None);
        assert_eq!(read_value(&store, "a"), Some("2".to_string()));
    }

    #[test]
    fn recreating_expired_key_resets_version() {
        let mut store = new_store();
        put(&mut store, "a", "1");
        put_with_ttl(&mut store, "a", "2", 10);
        store.clock().advance(10);

        let meta = put(&mut store, "a", "3");

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn purge_removes_only_expired_entries() {
        let mut store = new_store();
        put_with_ttl(&mut store, "a", "1", 10);
        put_with_ttl(&mut store, "b", "2", 10);
        put_with_ttl(&mut store, "c", "3", 500);
        put(&mut store, "d", "4");
        store.clock().advance(10);

        let first_purge = store.purge_expired();
        let second_purge = store.purge_expired();

        assert_eq!(first_purge, 2);
        assert_eq!(second_purge, 0);
        assert_eq!(scan_keys(&store, "", None), ["c", "d"]);
    }
}

mod conditional_set {
    use super::*;

    #[derive(Debug, Clone, Copy)]
    enum KeyState {
        Absent,
        Live,
        Expired,
    }

    fn store_with_key(state: KeyState) -> Store {
        let mut store = new_store();
        match state {
            KeyState::Absent => {}
            KeyState::Live => {
                put(&mut store, "k", "old");
            }
            KeyState::Expired => {
                put_with_ttl(&mut store, "k", "old", 0);
            }
        }
        store
    }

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

    fn if_version(expected: u64) -> SetOptions {
        SetOptions {
            expected_version: Some(expected),
            ..SetOptions::default()
        }
    }

    fn assert_outcomes(cases: Vec<(KeyState, SetOptions, Result<u64, StoreError>)>) {
        for (state, options, expected) in cases {
            let mut store = store_with_key(state);

            let result = store.set("k", b"new".to_vec(), options.clone());

            let version = result.map(|meta| meta.version);
            assert_eq!(version, expected, "{state:?} {options:?}");
        }
    }

    #[test]
    fn only_if_absent() {
        let exists = StoreError::KeyAlreadyExists { key: "k".into() };

        assert_outcomes(vec![
            (KeyState::Absent, if_absent(), Ok(1)),
            (KeyState::Live, if_absent(), Err(exists)),
            (KeyState::Expired, if_absent(), Ok(1)),
        ]);
    }

    #[test]
    fn only_if_present() {
        let not_found = StoreError::KeyNotFound { key: "k".into() };

        assert_outcomes(vec![
            (KeyState::Absent, if_present(), Err(not_found.clone())),
            (KeyState::Live, if_present(), Ok(2)),
            (KeyState::Expired, if_present(), Err(not_found)),
        ]);
    }

    #[test]
    fn expected_version() {
        assert_outcomes(vec![
            (KeyState::Absent, if_version(1), Err(mismatch("k", 1, None))),
            (KeyState::Live, if_version(1), Ok(2)),
            (
                KeyState::Live,
                if_version(7),
                Err(mismatch("k", 7, Some(1))),
            ),
            (
                KeyState::Expired,
                if_version(1),
                Err(mismatch("k", 1, None)),
            ),
        ]);
    }

    #[test]
    fn combined_options_follow_validation_order() {
        let exists = StoreError::KeyAlreadyExists { key: "k".into() };
        let not_found = StoreError::KeyNotFound { key: "k".into() };
        let all_conditions = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(7),
            ttl_ms: None,
        };
        let present_at_version = SetOptions {
            only_if_present: true,
            ..if_version(7)
        };

        assert_outcomes(vec![
            (KeyState::Live, all_conditions.clone(), Err(exists)),
            (KeyState::Absent, all_conditions, Err(not_found.clone())),
            (KeyState::Absent, present_at_version, Err(not_found)),
        ]);
    }

    #[test]
    fn failed_set_leaves_entry_unchanged() {
        let mut store = new_store();
        put(&mut store, "k", "old");
        let before = store.get("k");

        let options = SetOptions {
            ttl_ms: Some(0),
            ..if_version(7)
        };
        let result = store.set("k", b"new".to_vec(), options);

        assert!(result.is_err());
        assert_eq!(store.get("k"), before);
    }
}

mod delete_if_version {
    use super::*;

    #[test]
    fn matching_version_deletes_key() {
        let mut store = new_store();
        put(&mut store, "a", "1");

        let result = store.delete_if_version("a", 1);

        assert_eq!(result, Ok(true));
        assert_eq!(store.get("a"), Ok(None));
    }

    #[test]
    fn mismatched_version_keeps_key() {
        let mut store = new_store();
        put(&mut store, "a", "1");

        let result = store.delete_if_version("a", 2);

        assert_eq!(result, Err(mismatch("a", 2, Some(1))));
        assert_eq!(read_value(&store, "a"), Some("1".to_string()));
    }

    #[test]
    fn absent_key_is_a_mismatch() {
        let mut store = new_store();

        let result = store.delete_if_version("a", 1);

        assert_eq!(result, Err(mismatch("a", 1, None)));
    }

    #[test]
    fn expired_key_is_a_mismatch() {
        let mut store = new_store();
        put_with_ttl(&mut store, "a", "1", 0);

        let result = store.delete_if_version("a", 1);

        assert_eq!(result, Err(mismatch("a", 1, None)));
    }
}

mod scan_prefix {
    use super::*;

    fn seeded_store() -> Store {
        let mut store = new_store();
        for key in ["user:2", "order:1", "user:10", "user:1", "usez"] {
            put(&mut store, key, "v");
        }
        store
    }

    #[test]
    fn empty_prefix_returns_all_keys_in_order() {
        let store = seeded_store();

        let keys = scan_keys(&store, "", None);

        assert_eq!(keys, ["order:1", "user:1", "user:10", "user:2", "usez"]);
    }

    #[test]
    fn prefix_filters_keys() {
        let store = seeded_store();

        let keys = scan_keys(&store, "user:", None);

        assert_eq!(keys, ["user:1", "user:10", "user:2"]);
    }

    #[test]
    fn zero_limit_returns_nothing() {
        let store = seeded_store();

        assert!(store.scan_prefix("", Some(0)).is_empty());
    }

    #[test]
    fn limit_counts_only_live_entries() {
        let mut store = seeded_store();
        put_with_ttl(&mut store, "user:0", "v", 0);
        store.begin();
        store.delete("user:1").expect("delete should succeed");

        let keys = scan_keys(&store, "user:", Some(2));

        assert_eq!(keys, ["user:10", "user:2"]);
    }

    #[test]
    fn merges_transaction_layers_without_duplicates() {
        let mut store = seeded_store();
        store.begin();
        put(&mut store, "user:2", "updated");
        store.delete("user:10").expect("delete should succeed");
        store.begin();
        put(&mut store, "user:3", "inserted");

        let entries = store.scan_prefix("user:", None);

        let summary: Vec<(&str, &[u8], u64)> = entries
            .iter()
            .map(|entry| {
                (
                    entry.key.as_str(),
                    entry.value.as_slice(),
                    entry.meta.version,
                )
            })
            .collect();
        let expected: Vec<(&str, &[u8], u64)> = vec![
            ("user:1", b"v", 1),
            ("user:2", b"updated", 2),
            ("user:3", b"inserted", 1),
        ];
        assert_eq!(summary, expected);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn begin_and_end_track_depth() {
        let mut store = new_store();
        assert_eq!(store.tx_depth(), 0);

        store.begin();
        store.begin();
        store.begin();
        assert_eq!(store.tx_depth(), 3);

        store.commit().expect("commit should succeed");
        store.rollback().expect("rollback should succeed");
        assert_eq!(store.tx_depth(), 1);
    }

    #[test]
    fn commit_without_transaction_fails() {
        let mut store = new_store();

        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn rollback_without_transaction_fails() {
        let mut store = new_store();

        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn reads_see_uncommitted_writes() {
        let mut store = new_store();
        put(&mut store, "a", "base");
        store.begin();

        let meta = put(&mut store, "a", "tx");
        put(&mut store, "b", "new");

        assert_eq!(meta.version, 2);
        assert_eq!(read_value(&store, "a"), Some("tx".to_string()));
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn delete_in_inner_layer_shadows_outer_entries() {
        let mut store = new_store();
        put(&mut store, "base", "1");
        store.begin();
        put(&mut store, "outer", "2");
        store.begin();

        let base_delete = store.delete("base");
        let outer_delete = store.delete("outer");

        assert_eq!(base_delete, Ok(true));
        assert_eq!(outer_delete, Ok(true));
        assert_eq!(store.get("base"), Ok(None));
        assert_eq!(store.get("outer"), Ok(None));
        assert!(store.is_empty());
    }

    #[test]
    fn recreating_a_tombstoned_key_restarts_at_version_one() {
        let mut store = new_store();
        put(&mut store, "a", "1");
        put(&mut store, "a", "2");
        store.begin();
        store.delete("a").expect("delete should succeed");

        let meta = put(&mut store, "a", "3");

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn rollback_restores_previous_view() {
        let mut store = new_store();
        put(&mut store, "a", "base");
        store.begin();
        store.delete("a").expect("delete should succeed");
        put(&mut store, "b", "tx");

        store.rollback().expect("rollback should succeed");

        assert_eq!(read_value(&store, "a"), Some("base".to_string()));
        assert_eq!(store.get("b"), Ok(None));
    }

    #[test]
    fn commit_applies_writes_and_deletes_to_base() {
        let mut store = new_store();
        put(&mut store, "a", "1");
        put(&mut store, "b", "1");
        store.begin();
        store.delete("a").expect("delete should succeed");
        put(&mut store, "b", "2");
        put(&mut store, "c", "3");

        store.commit().expect("commit should succeed");

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(scan_keys(&store, "", None), ["b", "c"]);
        assert_eq!(read_value(&store, "b"), Some("2".to_string()));
    }

    #[test]
    fn inner_commit_is_discarded_by_outer_rollback() {
        let mut store = new_store();
        put(&mut store, "a", "base");
        store.begin();
        store.begin();
        store.delete("a").expect("delete should succeed");
        put(&mut store, "b", "inner");

        store.commit().expect("commit should succeed");
        assert_eq!(scan_keys(&store, "", None), ["b"]);
        store.rollback().expect("rollback should succeed");

        assert_eq!(scan_keys(&store, "", None), ["a"]);
    }

    #[test]
    fn inner_rollback_keeps_outer_writes_for_commit() {
        let mut store = new_store();
        store.begin();
        put(&mut store, "a", "outer");
        store.begin();
        put(&mut store, "a", "inner");

        store.rollback().expect("rollback should succeed");
        store.commit().expect("commit should succeed");

        assert_eq!(read_value(&store, "a"), Some("outer".to_string()));
    }

    #[test]
    fn three_levels_commit_into_base() {
        let mut store = new_store();
        put(&mut store, "a", "base");
        store.begin();
        put(&mut store, "b", "one");
        store.begin();
        store.delete("a").expect("delete should succeed");
        store.begin();
        put(&mut store, "c", "three");

        for _ in 0..3 {
            store.commit().expect("commit should succeed");
        }

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(scan_keys(&store, "", None), ["b", "c"]);
    }
}

mod transactional_purge {
    use super::*;

    #[test]
    fn counts_only_the_innermost_layer() {
        let mut store = new_store();
        put_with_ttl(&mut store, "base", "1", 10);
        store.begin();
        put_with_ttl(&mut store, "outer", "2", 10);
        store.begin();
        put_with_ttl(&mut store, "inner", "3", 10);
        store.clock().advance(10);

        let purged = store.purge_expired();

        assert_eq!(purged, 1);
    }

    #[test]
    fn does_not_resurrect_older_base_value() {
        let mut store = new_store();
        put(&mut store, "a", "base");
        store.begin();
        put_with_ttl(&mut store, "a", "tx", 10);
        store.clock().advance(10);

        store.purge_expired();

        assert_eq!(store.get("a"), Ok(None));
        store.commit().expect("commit should succeed");
        assert_eq!(store.get("a"), Ok(None));
    }

    #[test]
    fn does_not_resurrect_older_parent_value() {
        let mut store = new_store();
        store.begin();
        put(&mut store, "a", "parent");
        store.begin();
        put_with_ttl(&mut store, "a", "child", 10);
        store.clock().advance(10);

        store.purge_expired();

        assert_eq!(store.get("a"), Ok(None));
        store.commit().expect("commit should succeed");
        assert_eq!(store.get("a"), Ok(None));
    }
}

mod system_clock {
    use super::*;

    #[test]
    fn reports_current_unix_time() {
        let now_ms = SystemClock.now_ms();

        // 2020-01-01T00:00:00Z
        assert!(now_ms > 1_577_836_800_000);
    }
}

mod manual_clock {
    use super::*;

    #[test]
    fn set_replaces_time_and_advance_saturates() {
        let clock = ManualClock::new(5);

        clock.set(u64::MAX - 1);
        clock.advance(10);

        assert_eq!(clock.now_ms(), u64::MAX);
    }
}

mod error_display {
    use super::*;

    #[test]
    fn messages_name_the_key_and_versions() {
        let key = "user:1".to_string();
        let cases = [
            (StoreError::EmptyKey, vec!["empty"]),
            (StoreError::NoActiveTransaction, vec!["transaction"]),
            (mismatch("user:1", 41, Some(42)), vec!["user:1", "41", "42"]),
            (
                StoreError::KeyAlreadyExists { key: key.clone() },
                vec!["user:1"],
            ),
            (StoreError::KeyNotFound { key }, vec!["user:1"]),
        ];

        for (error, fragments) in cases {
            let message = error.to_string().to_lowercase();

            for fragment in fragments {
                assert!(message.contains(fragment), "{message:?} lacks {fragment:?}");
            }
        }
    }
}
