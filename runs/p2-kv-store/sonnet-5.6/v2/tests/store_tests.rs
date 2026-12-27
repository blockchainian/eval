use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

const START_MS: u64 = 1_000;

fn new_store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(START_MS))
}

fn ttl_options(ttl_ms: u64) -> SetOptions {
    SetOptions {
        ttl_ms: Some(ttl_ms),
        ..SetOptions::default()
    }
}

fn set_value(store: &mut KvStore<ManualClock>, key: &str, value: &str) -> EntryMeta {
    store
        .set(key, value.as_bytes().to_vec(), SetOptions::default())
        .expect("unconditional set succeeds")
}

fn read_value(store: &KvStore<ManualClock>, key: &str) -> Option<Vec<u8>> {
    let found_entry = store.get(key).expect("get succeeds");
    found_entry.map(|entry| entry.value)
}

fn scan_keys(store: &KvStore<ManualClock>, prefix: &str, limit: Option<usize>) -> Vec<String> {
    let entries: Vec<Entry> = store.scan_prefix(prefix, limit);
    entries.into_iter().map(|entry| entry.key).collect()
}

mod basic_operations {
    use super::*;

    #[test]
    fn set_then_get_returns_the_entry() {
        let mut store = new_store();

        let meta = set_value(&mut store, "alpha", "one");
        let found_entry = store.get("alpha").expect("get succeeds");

        let expected_meta = EntryMeta {
            version: 1,
            expires_at_ms: None,
        };
        let expected_entry = Entry {
            key: "alpha".to_string(),
            value: b"one".to_vec(),
            meta: expected_meta.clone(),
        };
        assert_eq!(meta, expected_meta);
        assert_eq!(found_entry, Some(expected_entry));
    }

    #[test]
    fn overwrite_increments_version() {
        let mut store = new_store();
        set_value(&mut store, "alpha", "one");

        let second_meta = set_value(&mut store, "alpha", "two");

        assert_eq!(second_meta.version, 2);
        assert_eq!(read_value(&store, "alpha"), Some(b"two".to_vec()));
    }

    #[test]
    fn delete_removes_live_key_once_and_restarts_versioning() {
        let mut store = new_store();
        set_value(&mut store, "alpha", "one");
        set_value(&mut store, "alpha", "two");

        let first_delete = store.delete("alpha");
        let second_delete = store.delete("alpha");

        assert_eq!(first_delete, Ok(true));
        assert_eq!(second_delete, Ok(false));
        assert_eq!(read_value(&store, "alpha"), None);

        let recreated_meta = set_value(&mut store, "alpha", "three");
        assert_eq!(recreated_meta.version, 1);
    }

    #[test]
    fn len_and_is_empty_track_live_keys() {
        let mut store = new_store();
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);

        set_value(&mut store, "alpha", "one");
        set_value(&mut store, "beta", "two");
        set_value(&mut store, "alpha", "three");

        assert!(!store.is_empty());
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn empty_key_is_rejected_by_every_keyed_operation() {
        let mut store = new_store();

        let get_result = store.get("");
        let set_result = store.set("", Vec::new(), SetOptions::default());
        let delete_result = store.delete("");
        let versioned_delete_result = store.delete_if_version("", 1);

        assert_eq!(get_result, Err(StoreError::EmptyKey));
        assert_eq!(set_result, Err(StoreError::EmptyKey));
        assert_eq!(delete_result, Err(StoreError::EmptyKey));
        assert_eq!(versioned_delete_result, Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn entry_is_live_before_expiry_and_gone_at_the_boundary() {
        let mut store = new_store();
        let meta = store
            .set("alpha", b"one".to_vec(), ttl_options(10))
            .expect("set succeeds");
        assert_eq!(meta.expires_at_ms, Some(START_MS + 10));

        store.clock().advance(9);
        assert_eq!(read_value(&store, "alpha"), Some(b"one".to_vec()));
        assert_eq!(store.len(), 1);

        store.clock().advance(1);
        assert_eq!(read_value(&store, "alpha"), None);
        assert!(store.is_empty());
        assert_eq!(store.delete("alpha"), Ok(false));
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = new_store();

        let meta = store
            .set("alpha", b"one".to_vec(), ttl_options(0))
            .expect("set succeeds");

        assert_eq!(meta.expires_at_ms, Some(START_MS));
        assert_eq!(read_value(&store, "alpha"), None);
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn recreating_an_expired_key_resets_version() {
        let mut store = new_store();
        set_value(&mut store, "alpha", "one");
        store
            .set("alpha", b"two".to_vec(), ttl_options(5))
            .expect("set succeeds");
        store.clock().advance(5);

        let recreated_meta = set_value(&mut store, "alpha", "three");

        assert_eq!(recreated_meta.version, 1);
        assert_eq!(recreated_meta.expires_at_ms, None);
    }

    #[test]
    fn huge_ttl_saturates_expiry_timestamp() {
        let mut store = new_store();

        let meta = store
            .set("alpha", b"one".to_vec(), ttl_options(u64::MAX))
            .expect("set succeeds");

        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
    }

    #[test]
    fn purge_expired_removes_only_expired_entries() {
        let mut store = new_store();
        store
            .set("short", b"one".to_vec(), ttl_options(5))
            .expect("set succeeds");
        store
            .set("long", b"two".to_vec(), ttl_options(50))
            .expect("set succeeds");
        set_value(&mut store, "forever", "three");
        store.clock().set(START_MS + 5);

        let first_purged_count = store.purge_expired();
        let second_purged_count = store.purge_expired();

        assert_eq!(first_purged_count, 1);
        assert_eq!(second_purged_count, 0);
        assert_eq!(scan_keys(&store, "", None), ["forever", "long"]);
    }
}

mod conditional_set {
    use super::*;

    fn absent_and_expired_stores() -> [KvStore<ManualClock>; 2] {
        let absent_store = new_store();

        let mut expired_store = new_store();
        expired_store
            .set("alpha", b"old".to_vec(), ttl_options(0))
            .expect("set succeeds");

        [absent_store, expired_store]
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

    fn expecting_version(expected_version: u64) -> SetOptions {
        SetOptions {
            expected_version: Some(expected_version),
            ..SetOptions::default()
        }
    }

    #[test]
    fn absent_or_expired_key_satisfies_only_if_absent() {
        for mut store in absent_and_expired_stores() {
            let result = store.set("alpha", b"new".to_vec(), only_if_absent());

            assert_eq!(result.map(|meta| meta.version), Ok(1));
        }
    }

    #[test]
    fn absent_or_expired_key_fails_presence_and_version_conditions() {
        let not_found = StoreError::KeyNotFound {
            key: "alpha".to_string(),
        };
        let cases = [
            (only_if_present(), not_found.clone()),
            (
                expecting_version(1),
                StoreError::VersionMismatch {
                    key: "alpha".to_string(),
                    expected: 1,
                    actual: None,
                },
            ),
            (
                SetOptions {
                    only_if_absent: true,
                    only_if_present: true,
                    ..SetOptions::default()
                },
                not_found.clone(),
            ),
            (
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(1),
                    ..SetOptions::default()
                },
                not_found,
            ),
        ];

        for mut store in absent_and_expired_stores() {
            for (options, expected_error) in cases.clone() {
                let result = store.set("alpha", b"new".to_vec(), options);

                assert_eq!(result, Err(expected_error));
                assert!(store.is_empty());
            }
        }
    }

    #[test]
    fn live_key_rejects_failed_conditions_without_mutation() {
        let mut store = new_store();
        set_value(&mut store, "alpha", "one");
        let original_entry = store.get("alpha");
        let already_exists = StoreError::KeyAlreadyExists {
            key: "alpha".to_string(),
        };
        let cases = [
            (only_if_absent(), already_exists.clone()),
            (
                expecting_version(7),
                StoreError::VersionMismatch {
                    key: "alpha".to_string(),
                    expected: 7,
                    actual: Some(1),
                },
            ),
            (
                SetOptions {
                    only_if_absent: true,
                    only_if_present: true,
                    ..SetOptions::default()
                },
                already_exists.clone(),
            ),
            (
                SetOptions {
                    only_if_absent: true,
                    expected_version: Some(7),
                    ..SetOptions::default()
                },
                already_exists,
            ),
        ];

        for (options, expected_error) in cases {
            let result = store.set("alpha", b"two".to_vec(), options);

            assert_eq!(result, Err(expected_error));
            assert_eq!(store.get("alpha"), original_entry);
        }
    }

    #[test]
    fn live_key_accepts_satisfied_conditions() {
        let mut store = new_store();
        set_value(&mut store, "alpha", "one");
        let options = SetOptions {
            ttl_ms: Some(10),
            only_if_present: true,
            expected_version: Some(1),
            ..SetOptions::default()
        };

        let result = store.set("alpha", b"two".to_vec(), options);

        let expected_meta = EntryMeta {
            version: 2,
            expires_at_ms: Some(START_MS + 10),
        };
        assert_eq!(result, Ok(expected_meta));
        assert_eq!(read_value(&store, "alpha"), Some(b"two".to_vec()));
    }
}

mod delete_if_version {
    use super::*;

    fn mismatch(expected: u64, actual: Option<u64>) -> StoreError {
        StoreError::VersionMismatch {
            key: "alpha".to_string(),
            expected,
            actual,
        }
    }

    #[test]
    fn matching_version_deletes_the_key() {
        let mut store = new_store();
        set_value(&mut store, "alpha", "one");

        let result = store.delete_if_version("alpha", 1);

        assert_eq!(result, Ok(true));
        assert_eq!(read_value(&store, "alpha"), None);
    }

    #[test]
    fn mismatched_version_keeps_the_key() {
        let mut store = new_store();
        set_value(&mut store, "alpha", "one");

        let result = store.delete_if_version("alpha", 2);

        assert_eq!(result, Err(mismatch(2, Some(1))));
        assert_eq!(read_value(&store, "alpha"), Some(b"one".to_vec()));
    }

    #[test]
    fn absent_key_reports_no_actual_version() {
        let mut store = new_store();

        let result = store.delete_if_version("alpha", 1);

        assert_eq!(result, Err(mismatch(1, None)));
    }

    #[test]
    fn expired_key_reports_no_actual_version() {
        let mut store = new_store();
        store
            .set("alpha", b"one".to_vec(), ttl_options(5))
            .expect("set succeeds");
        store.clock().advance(5);

        let result = store.delete_if_version("alpha", 1);

        assert_eq!(result, Err(mismatch(1, None)));
    }
}

mod prefix_scan {
    use super::*;

    fn populated_store() -> KvStore<ManualClock> {
        let mut store = new_store();
        for key in ["user:2", "order:1", "user:10", "user:1", "use"] {
            set_value(&mut store, key, "value");
        }
        store
    }

    #[test]
    fn returns_matching_keys_in_lexicographic_order() {
        let store = populated_store();
        let cases: [(&str, &[&str]); 3] = [
            ("", &["order:1", "use", "user:1", "user:10", "user:2"]),
            ("user:", &["user:1", "user:10", "user:2"]),
            ("missing", &[]),
        ];

        for (prefix, expected_keys) in cases {
            assert_eq!(scan_keys(&store, prefix, None), expected_keys);
        }
    }

    #[test]
    fn limit_caps_the_number_of_entries() {
        let store = populated_store();
        let cases: [(usize, &[&str]); 3] = [
            (0, &[]),
            (2, &["user:1", "user:10"]),
            (9, &["user:1", "user:10", "user:2"]),
        ];

        for (limit, expected_keys) in cases {
            assert_eq!(scan_keys(&store, "user:", Some(limit)), expected_keys);
        }
    }

    #[test]
    fn expired_keys_are_excluded_before_applying_the_limit() {
        let mut store = populated_store();
        store
            .set("user:0", b"short".to_vec(), ttl_options(5))
            .expect("set succeeds");
        store.clock().advance(5);

        let keys = scan_keys(&store, "user:", Some(2));

        assert_eq!(keys, ["user:1", "user:10"]);
    }

    #[test]
    fn reflects_transactional_writes_without_duplicates() {
        let mut store = populated_store();
        store.begin();
        set_value(&mut store, "user:3", "inserted");
        set_value(&mut store, "user:10", "updated");
        store.begin();
        assert_eq!(store.delete("user:1"), Ok(true));

        let entries = store.scan_prefix("user:", None);

        let found_pairs: Vec<(&str, &[u8])> = entries
            .iter()
            .map(|entry| (entry.key.as_str(), entry.value.as_slice()))
            .collect();
        let expected_pairs: [(&str, &[u8]); 3] = [
            ("user:10", b"updated"),
            ("user:2", b"value"),
            ("user:3", b"inserted"),
        ];
        assert_eq!(found_pairs, expected_pairs);
        assert_eq!(scan_keys(&store, "user:", Some(1)), ["user:10"]);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn reads_see_own_writes_and_deletes() {
        let mut store = new_store();
        set_value(&mut store, "kept", "base");
        set_value(&mut store, "removed", "base");

        store.begin();
        let updated_meta = set_value(&mut store, "kept", "changed");
        set_value(&mut store, "added", "new");
        assert_eq!(store.delete("removed"), Ok(true));

        assert_eq!(store.tx_depth(), 1);
        assert_eq!(updated_meta.version, 2);
        assert_eq!(read_value(&store, "kept"), Some(b"changed".to_vec()));
        assert_eq!(read_value(&store, "added"), Some(b"new".to_vec()));
        assert_eq!(read_value(&store, "removed"), None);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn inner_tombstone_shadows_outer_layers_until_rolled_back() {
        let mut store = new_store();
        set_value(&mut store, "base_key", "base");
        store.begin();
        set_value(&mut store, "outer_key", "outer");

        store.begin();
        assert_eq!(store.delete("base_key"), Ok(true));
        assert_eq!(store.delete("outer_key"), Ok(true));
        assert!(store.is_empty());

        assert_eq!(store.rollback(), Ok(()));
        assert_eq!(scan_keys(&store, "", None), ["base_key", "outer_key"]);
    }

    #[test]
    fn inner_commit_is_discarded_by_outer_rollback() {
        let mut store = new_store();
        set_value(&mut store, "alpha", "base");
        store.begin();
        store.begin();
        set_value(&mut store, "alpha", "inner");
        set_value(&mut store, "beta", "inner");

        assert_eq!(store.commit(), Ok(()));
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(read_value(&store, "alpha"), Some(b"inner".to_vec()));

        assert_eq!(store.rollback(), Ok(()));
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(read_value(&store, "alpha"), Some(b"base".to_vec()));
        assert_eq!(read_value(&store, "beta"), None);
    }

    #[test]
    fn outer_commit_keeps_only_outer_writes_after_inner_rollback() {
        let mut store = new_store();
        store.begin();
        set_value(&mut store, "alpha", "outer");
        store.begin();
        set_value(&mut store, "alpha", "inner");
        set_value(&mut store, "beta", "inner");

        assert_eq!(store.rollback(), Ok(()));
        assert_eq!(store.commit(), Ok(()));

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(read_value(&store, "alpha"), Some(b"outer".to_vec()));
        assert_eq!(read_value(&store, "beta"), None);
    }

    #[test]
    fn committing_three_levels_merges_writes_and_deletes_into_base() {
        let mut store = new_store();
        set_value(&mut store, "doomed", "base");
        store.begin();
        set_value(&mut store, "first", "level1");
        store.begin();
        set_value(&mut store, "second", "level2");
        store.begin();
        assert_eq!(store.delete("doomed"), Ok(true));
        set_value(&mut store, "first", "level3");
        assert_eq!(store.tx_depth(), 3);

        for _ in 0..3 {
            assert_eq!(store.commit(), Ok(()));
        }

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(scan_keys(&store, "", None), ["first", "second"]);
        assert_eq!(read_value(&store, "first"), Some(b"level3".to_vec()));
    }

    #[test]
    fn commit_and_rollback_require_an_active_transaction() {
        let mut store = new_store();

        let commit_result = store.commit();
        let rollback_result = store.rollback();

        assert_eq!(commit_result, Err(StoreError::NoActiveTransaction));
        assert_eq!(rollback_result, Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn purging_an_expired_overwrite_does_not_revive_the_base_value() {
        let mut store = new_store();
        set_value(&mut store, "alpha", "base");
        store.begin();
        store
            .set("alpha", b"doomed".to_vec(), ttl_options(0))
            .expect("set succeeds");

        let purged_count = store.purge_expired();

        assert_eq!(purged_count, 1);
        assert_eq!(read_value(&store, "alpha"), None);

        assert_eq!(store.commit(), Ok(()));
        assert_eq!(read_value(&store, "alpha"), None);
        assert!(store.is_empty());
    }
}

mod system_clock {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn unix_now_ms() -> u64 {
        let elapsed = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system time is after the epoch");
        elapsed.as_millis() as u64
    }

    #[test]
    fn reports_current_unix_time_in_milliseconds() {
        let before_ms = unix_now_ms();

        let observed_ms = SystemClock.now_ms();

        let after_ms = unix_now_ms();
        assert!((before_ms..=after_ms).contains(&observed_ms));
    }
}

mod error_display {
    use super::*;

    #[test]
    fn messages_describe_each_variant() {
        let key = "alpha".to_string();
        let cases: [(StoreError, &[&str]); 5] = [
            (StoreError::EmptyKey, &["key"]),
            (StoreError::NoActiveTransaction, &["transaction"]),
            (
                StoreError::VersionMismatch {
                    key: key.clone(),
                    expected: 41,
                    actual: Some(73),
                },
                &["alpha", "41", "73"],
            ),
            (
                StoreError::KeyAlreadyExists { key: key.clone() },
                &["alpha"],
            ),
            (StoreError::KeyNotFound { key }, &["alpha"]),
        ];

        for (store_error, expected_fragments) in cases {
            let boxed_error: Box<dyn std::error::Error> = Box::new(store_error);
            let message = boxed_error.to_string().to_lowercase();

            for fragment in expected_fragments {
                assert!(message.contains(fragment), "{message:?} lacks {fragment:?}");
            }
        }
    }
}
