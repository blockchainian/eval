use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

const START_MS: u64 = 1_000;

fn new_store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(START_MS))
}

fn put(store: &mut KvStore<ManualClock>, key: &str, value: &str) -> EntryMeta {
    store
        .set(key, value.as_bytes().to_vec(), SetOptions::default())
        .expect("plain set succeeds")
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
        .expect("set with ttl succeeds")
}

fn value_of(store: &KvStore<ManualClock>, key: &str) -> Option<String> {
    store
        .get(key)
        .expect("valid key")
        .map(|entry| String::from_utf8(entry.value).expect("utf-8 value"))
}

fn version_of(store: &KvStore<ManualClock>, key: &str) -> Option<u64> {
    store
        .get(key)
        .expect("valid key")
        .map(|entry| entry.meta.version)
}

fn scanned_keys(store: &KvStore<ManualClock>, prefix: &str, limit: Option<usize>) -> Vec<String> {
    store
        .scan_prefix(prefix, limit)
        .into_iter()
        .map(|entry| entry.key)
        .collect()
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
    fn new_store_is_empty() {
        let store = new_store();

        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("missing"), Ok(None));
    }

    #[test]
    fn set_then_get_returns_entry_with_version_one() {
        let mut store = new_store();

        let meta = put(&mut store, "a", "1");

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None
            }
        );
        assert_eq!(
            store.get("a"),
            Ok(Some(Entry {
                key: "a".to_string(),
                value: b"1".to_vec(),
                meta,
            }))
        );
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
    }

    #[test]
    fn set_accepts_owned_string_keys_and_arbitrary_bytes() {
        let mut store = new_store();

        store
            .set(String::from("bin"), vec![0, 255, 7], SetOptions::default())
            .unwrap();

        assert_eq!(store.get("bin").unwrap().unwrap().value, vec![0, 255, 7]);
    }

    #[test]
    fn overwrite_increments_version_and_replaces_value() {
        let mut store = new_store();

        let versions: Vec<u64> = ["v1", "v2", "v3"]
            .iter()
            .map(|value| put(&mut store, "k", value).version)
            .collect();

        assert_eq!(versions, vec![1, 2, 3]);
        assert_eq!(value_of(&store, "k").as_deref(), Some("v3"));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn overwrite_without_ttl_clears_previous_expiration() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", "v1", 50);

        let meta = put(&mut store, "k", "v2");

        assert_eq!(meta.expires_at_ms, None);
        store.clock().advance(100);
        assert_eq!(value_of(&store, "k").as_deref(), Some("v2"));
    }

    #[test]
    fn delete_removes_live_key_and_reports_absence() {
        let mut store = new_store();
        put(&mut store, "a", "1");
        put(&mut store, "b", "2");

        assert_eq!(store.delete("a"), Ok(true));
        assert_eq!(store.delete("a"), Ok(false));
        assert_eq!(store.delete("never"), Ok(false));
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn recreating_deleted_key_resets_version() {
        let mut store = new_store();
        put(&mut store, "k", "v1");
        put(&mut store, "k", "v2");
        store.delete("k").unwrap();

        assert_eq!(put(&mut store, "k", "v3").version, 1);
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn empty_key_is_rejected_by_every_keyed_operation() {
        let mut store = new_store();

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set("", b"v".to_vec(), SetOptions::default()),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }

    #[test]
    fn empty_key_check_precedes_conditional_checks() {
        let mut store = new_store();
        let options = SetOptions {
            only_if_present: true,
            expected_version: Some(9),
            ..SetOptions::default()
        };

        assert_eq!(
            store.set("", b"v".to_vec(), options),
            Err(StoreError::EmptyKey)
        );
    }
}

mod ttl {
    use super::*;

    #[test]
    fn expires_at_is_now_plus_ttl() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "k", "v", 100);

        assert_eq!(meta.expires_at_ms, Some(START_MS + 100));
        assert_eq!(store.get("k").unwrap().unwrap().meta, meta);
    }

    #[test]
    fn entry_is_visible_before_expiry_and_gone_at_exact_boundary() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", "v", 100);

        store.clock().set(START_MS + 99);
        assert_eq!(value_of(&store, "k").as_deref(), Some("v"));
        assert_eq!(store.len(), 1);

        store.clock().set(START_MS + 100);
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.delete("k"), Ok(false));
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "k", "v", 0);

        assert_eq!(meta.expires_at_ms, Some(START_MS));
        assert_eq!(store.get("k"), Ok(None));
        assert!(store.is_empty());
    }

    #[test]
    fn huge_ttl_saturates_instead_of_overflowing() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "k", "v", u64::MAX);

        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert_eq!(value_of(&store, "k").as_deref(), Some("v"));
    }

    #[test]
    fn recreating_expired_key_resets_version_to_one() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", "v1", 10);
        put_with_ttl(&mut store, "k", "v2", 10);
        assert_eq!(version_of(&store, "k"), Some(2));

        store.clock().advance(10);

        assert_eq!(put(&mut store, "k", "v3").version, 1);
        assert_eq!(value_of(&store, "k").as_deref(), Some("v3"));
    }

    #[test]
    fn purge_expired_removes_only_expired_base_entries() {
        let mut store = new_store();
        put_with_ttl(&mut store, "short1", "v", 10);
        put_with_ttl(&mut store, "short2", "v", 20);
        put_with_ttl(&mut store, "long", "v", 1_000);
        put(&mut store, "forever", "v");

        store.clock().advance(20);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(scanned_keys(&store, "", None), vec!["forever", "long"]);
    }

    #[test]
    fn purge_expired_inside_transaction_only_touches_innermost_layer() {
        let mut store = new_store();
        put_with_ttl(&mut store, "base", "v", 10);
        store.begin();
        put_with_ttl(&mut store, "outer", "v", 10);
        store.begin();
        put_with_ttl(&mut store, "inner1", "v", 10);
        put_with_ttl(&mut store, "inner2", "v", 10);
        put(&mut store, "inner_live", "v");

        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert!(store.is_empty());
    }

    #[test]
    fn purged_transaction_write_still_shadows_outer_value() {
        let mut store = new_store();
        put(&mut store, "k", "base");
        store.begin();
        put_with_ttl(&mut store, "k", "temp", 5);
        store.clock().advance(5);

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("k"), Ok(None));

        store.commit().unwrap();
        assert_eq!(store.get("k"), Ok(None));
        assert!(store.is_empty());
    }
}

mod conditional_set {
    use super::*;

    fn absent_only() -> SetOptions {
        SetOptions {
            only_if_absent: true,
            ..SetOptions::default()
        }
    }

    fn present_only() -> SetOptions {
        SetOptions {
            only_if_present: true,
            ..SetOptions::default()
        }
    }

    fn expecting(version: u64) -> SetOptions {
        SetOptions {
            expected_version: Some(version),
            ..SetOptions::default()
        }
    }

    /// Prepares "k" in one of three states: absent, live at version 2, or expired.
    fn store_with_key(state: &str) -> KvStore<ManualClock> {
        let mut store = new_store();
        match state {
            "absent" => {}
            "live" => {
                put(&mut store, "k", "old");
                put(&mut store, "k", "old");
            }
            "expired" => {
                put_with_ttl(&mut store, "k", "old", 10);
                put_with_ttl(&mut store, "k", "old", 10);
                store.clock().advance(10);
            }
            other => panic!("unknown state {other}"),
        }
        store
    }

    #[test]
    fn options_are_evaluated_against_live_state() {
        let key_exists = || StoreError::KeyAlreadyExists {
            key: "k".to_string(),
        };
        let key_missing = || StoreError::KeyNotFound {
            key: "k".to_string(),
        };
        let cases: Vec<(&str, SetOptions, Result<u64, StoreError>)> = vec![
            ("absent", absent_only(), Ok(1)),
            ("live", absent_only(), Err(key_exists())),
            ("expired", absent_only(), Ok(1)),
            ("absent", present_only(), Err(key_missing())),
            ("live", present_only(), Ok(3)),
            ("expired", present_only(), Err(key_missing())),
            ("absent", expecting(1), Err(mismatch("k", 1, None))),
            ("live", expecting(2), Ok(3)),
            ("live", expecting(1), Err(mismatch("k", 1, Some(2)))),
            ("expired", expecting(2), Err(mismatch("k", 2, None))),
        ];

        for (state, options, expected) in cases {
            let mut store = store_with_key(state);
            let before = store.get("k").unwrap();

            let result = store
                .set("k", b"new".to_vec(), options.clone())
                .map(|meta| meta.version);

            assert_eq!(result, expected, "state={state} options={options:?}");
            if expected.is_ok() {
                assert_eq!(value_of(&store, "k").as_deref(), Some("new"));
            } else {
                assert_eq!(
                    store.get("k").unwrap(),
                    before,
                    "failed set must not mutate"
                );
            }
        }
    }

    #[test]
    fn combined_options_follow_validation_order() {
        let both_flags = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            ..SetOptions::default()
        };
        assert_eq!(
            store_with_key("live").set("k", vec![], both_flags.clone()),
            Err(StoreError::KeyAlreadyExists {
                key: "k".to_string()
            })
        );
        assert_eq!(
            store_with_key("absent").set("k", vec![], both_flags),
            Err(StoreError::KeyNotFound {
                key: "k".to_string()
            })
        );

        let absent_with_version = SetOptions {
            only_if_absent: true,
            expected_version: Some(2),
            ..SetOptions::default()
        };
        assert_eq!(
            store_with_key("live").set("k", vec![], absent_with_version.clone()),
            Err(StoreError::KeyAlreadyExists {
                key: "k".to_string()
            })
        );
        assert_eq!(
            store_with_key("absent").set("k", vec![], absent_with_version),
            Err(mismatch("k", 2, None))
        );

        let present_with_version = SetOptions {
            only_if_present: true,
            expected_version: Some(5),
            ..SetOptions::default()
        };
        assert_eq!(
            store_with_key("absent").set("k", vec![], present_with_version.clone()),
            Err(StoreError::KeyNotFound {
                key: "k".to_string()
            })
        );
        assert_eq!(
            store_with_key("live").set("k", vec![], present_with_version),
            Err(mismatch("k", 5, Some(2)))
        );
    }

    #[test]
    fn conditional_set_with_ttl_applies_both() {
        let mut store = store_with_key("live");
        let options = SetOptions {
            ttl_ms: Some(30),
            expected_version: Some(2),
            only_if_present: true,
            ..SetOptions::default()
        };

        let meta = store.set("k", b"new".to_vec(), options).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 3,
                expires_at_ms: Some(START_MS + 30)
            }
        );
    }

    #[test]
    fn failed_set_does_not_create_key() {
        let mut store = new_store();

        assert!(store.set("k", b"v".to_vec(), present_only()).is_err());
        assert!(store.set("k", b"v".to_vec(), expecting(1)).is_err());
        assert!(store.is_empty());
    }
}

mod delete_if_version {
    use super::*;

    #[test]
    fn matching_version_deletes_key() {
        let mut store = new_store();
        put(&mut store, "k", "v1");
        put(&mut store, "k", "v2");

        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert_eq!(store.get("k"), Ok(None));
    }

    #[test]
    fn mismatched_version_fails_without_deleting() {
        let mut store = new_store();
        put(&mut store, "k", "v1");

        assert_eq!(
            store.delete_if_version("k", 7),
            Err(mismatch("k", 7, Some(1)))
        );
        assert_eq!(value_of(&store, "k").as_deref(), Some("v1"));
    }

    #[test]
    fn absent_and_expired_keys_report_missing_version() {
        let mut store = new_store();
        put_with_ttl(&mut store, "gone", "v", 10);
        store.clock().advance(10);

        assert_eq!(
            store.delete_if_version("never", 1),
            Err(mismatch("never", 1, None))
        );
        assert_eq!(
            store.delete_if_version("gone", 1),
            Err(mismatch("gone", 1, None))
        );
    }

    #[test]
    fn works_inside_transactions() {
        let mut store = new_store();
        put(&mut store, "k", "v1");
        store.begin();
        put(&mut store, "k", "v2");

        assert_eq!(
            store.delete_if_version("k", 1),
            Err(mismatch("k", 1, Some(2)))
        );
        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert_eq!(store.get("k"), Ok(None));

        store.rollback().unwrap();
        assert_eq!(version_of(&store, "k"), Some(1));
    }
}

mod scan_prefix {
    use super::*;

    fn seeded_store() -> KvStore<ManualClock> {
        let mut store = new_store();
        for key in ["user:2", "user:10", "admin", "user:1", "users", "u"] {
            put(&mut store, key, key);
        }
        store
    }

    #[test]
    fn empty_prefix_returns_all_keys_in_order() {
        let store = seeded_store();

        assert_eq!(
            scanned_keys(&store, "", None),
            vec!["admin", "u", "user:1", "user:10", "user:2", "users"]
        );
    }

    #[test]
    fn specific_prefix_filters_and_orders() {
        let store = seeded_store();
        let cases: [(&str, Vec<&str>); 4] = [
            ("user:", vec!["user:1", "user:10", "user:2"]),
            ("user", vec!["user:1", "user:10", "user:2", "users"]),
            ("user:1", vec!["user:1", "user:10"]),
            ("zzz", vec![]),
        ];

        for (prefix, expected) in cases {
            assert_eq!(
                scanned_keys(&store, prefix, None),
                expected,
                "prefix={prefix}"
            );
        }
    }

    #[test]
    fn returns_full_entries() {
        let mut store = new_store();
        put(&mut store, "p:a", "x");
        put(&mut store, "p:a", "y");

        assert_eq!(
            store.scan_prefix("p:", None),
            vec![Entry {
                key: "p:a".to_string(),
                value: b"y".to_vec(),
                meta: EntryMeta {
                    version: 2,
                    expires_at_ms: None
                },
            }]
        );
    }

    #[test]
    fn limit_caps_result_count() {
        let store = seeded_store();
        let cases: [(Option<usize>, Vec<&str>); 4] = [
            (Some(0), vec![]),
            (Some(2), vec!["user:1", "user:10"]),
            (Some(4), vec!["user:1", "user:10", "user:2", "users"]),
            (Some(100), vec!["user:1", "user:10", "user:2", "users"]),
        ];

        for (limit, expected) in cases {
            assert_eq!(
                scanned_keys(&store, "user", limit),
                expected,
                "limit={limit:?}"
            );
        }
    }

    #[test]
    fn excludes_expired_keys() {
        let mut store = new_store();
        put(&mut store, "k:1", "v");
        put_with_ttl(&mut store, "k:2", "v", 5);
        put(&mut store, "k:3", "v");
        store.clock().advance(5);

        assert_eq!(scanned_keys(&store, "k:", None), vec!["k:1", "k:3"]);
        assert_eq!(scanned_keys(&store, "k:", Some(2)), vec!["k:1", "k:3"]);
    }

    #[test]
    fn reflects_transaction_inserts_updates_and_deletes_without_duplicates() {
        let mut store = new_store();
        put(&mut store, "k:1", "base");
        put(&mut store, "k:2", "base");
        put(&mut store, "k:3", "base");
        store.begin();
        put(&mut store, "k:2", "outer");
        put(&mut store, "k:4", "outer");
        store.delete("k:3").unwrap();
        store.begin();
        put(&mut store, "k:0", "inner");
        put(&mut store, "k:2", "inner");
        store.delete("k:1").unwrap();
        put(&mut store, "k:3", "inner");

        let entries: Vec<(String, String, u64)> = store
            .scan_prefix("k:", None)
            .into_iter()
            .map(|entry| {
                (
                    entry.key,
                    String::from_utf8(entry.value).unwrap(),
                    entry.meta.version,
                )
            })
            .collect();

        assert_eq!(
            entries,
            vec![
                ("k:0".to_string(), "inner".to_string(), 1),
                ("k:2".to_string(), "inner".to_string(), 3),
                ("k:3".to_string(), "inner".to_string(), 1),
                ("k:4".to_string(), "outer".to_string(), 1),
            ]
        );
        assert_eq!(scanned_keys(&store, "k:", Some(2)), vec!["k:0", "k:2"]);
        assert_eq!(store.len(), 4);
    }

    #[test]
    fn excludes_expired_transaction_writes_that_shadow_base() {
        let mut store = new_store();
        put(&mut store, "k", "base");
        store.begin();
        put_with_ttl(&mut store, "k", "temp", 5);
        store.clock().advance(5);

        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.get("k"), Ok(None));
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_without_transaction_fail() {
        let mut store = new_store();

        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));

        store.begin();
        store.commit().unwrap();
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn tx_depth_tracks_begin_commit_and_rollback() {
        let mut store = new_store();
        let mut depths = vec![store.tx_depth()];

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

        assert_eq!(depths, vec![0, 1, 2, 3, 2, 1, 0]);
    }

    #[test]
    fn single_transaction_reads_its_own_writes_and_commits() {
        let mut store = new_store();
        put(&mut store, "keep", "base");
        put(&mut store, "drop", "base");

        store.begin();
        assert_eq!(put(&mut store, "keep", "tx").version, 2);
        put(&mut store, "new", "tx");
        assert_eq!(store.delete("drop"), Ok(true));
        assert_eq!(store.delete("drop"), Ok(false));

        assert_eq!(value_of(&store, "keep").as_deref(), Some("tx"));
        assert_eq!(value_of(&store, "new").as_deref(), Some("tx"));
        assert_eq!(store.get("drop"), Ok(None));
        assert_eq!(store.len(), 2);

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(scanned_keys(&store, "", None), vec!["keep", "new"]);
        assert_eq!(version_of(&store, "keep"), Some(2));
    }

    #[test]
    fn single_transaction_rollback_restores_base() {
        let mut store = new_store();
        put(&mut store, "a", "base");
        put(&mut store, "b", "base");

        store.begin();
        put(&mut store, "a", "tx");
        put(&mut store, "c", "tx");
        store.delete("b").unwrap();
        store.rollback().unwrap();

        assert_eq!(value_of(&store, "a").as_deref(), Some("base"));
        assert_eq!(version_of(&store, "a"), Some(1));
        assert_eq!(value_of(&store, "b").as_deref(), Some("base"));
        assert_eq!(store.get("c"), Ok(None));
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn delete_then_recreate_in_transaction_starts_at_version_one() {
        let mut store = new_store();
        put(&mut store, "k", "v1");
        put(&mut store, "k", "v2");

        store.begin();
        store.delete("k").unwrap();
        assert_eq!(put(&mut store, "k", "v3").version, 1);
        store.commit().unwrap();

        assert_eq!(version_of(&store, "k"), Some(1));
    }

    #[test]
    fn conditional_checks_see_transaction_state() {
        let mut store = new_store();
        put(&mut store, "k", "base");
        store.begin();
        store.delete("k").unwrap();

        let absent_only = SetOptions {
            only_if_absent: true,
            ..SetOptions::default()
        };
        assert_eq!(
            store.set("k", b"tx".to_vec(), absent_only).unwrap().version,
            1
        );
        assert_eq!(
            store.set(
                "k",
                b"again".to_vec(),
                SetOptions {
                    expected_version: Some(2),
                    ..SetOptions::default()
                }
            ),
            Err(mismatch("k", 2, Some(1)))
        );
    }

    #[test]
    fn inner_delete_shadows_outer_layers_and_base() {
        let mut store = new_store();
        put(&mut store, "base_key", "base");
        store.begin();
        put(&mut store, "outer_key", "outer");
        store.begin();

        assert_eq!(store.delete("base_key"), Ok(true));
        assert_eq!(store.delete("outer_key"), Ok(true));

        assert_eq!(store.get("base_key"), Ok(None));
        assert_eq!(store.get("outer_key"), Ok(None));
        assert!(store.is_empty());

        store.rollback().unwrap();
        assert_eq!(value_of(&store, "base_key").as_deref(), Some("base"));
        assert_eq!(value_of(&store, "outer_key").as_deref(), Some("outer"));
    }

    #[test]
    fn inner_commit_then_outer_rollback_discards_everything() {
        let mut store = new_store();
        put(&mut store, "k", "base");

        store.begin();
        put(&mut store, "outer", "v");
        store.begin();
        put(&mut store, "k", "inner");
        put(&mut store, "inner", "v");
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 1);
        assert_eq!(value_of(&store, "k").as_deref(), Some("inner"));
        assert_eq!(value_of(&store, "inner").as_deref(), Some("v"));

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(scanned_keys(&store, "", None), vec!["k"]);
        assert_eq!(value_of(&store, "k").as_deref(), Some("base"));
        assert_eq!(version_of(&store, "k"), Some(1));
    }

    #[test]
    fn inner_rollback_then_outer_commit_keeps_only_outer_writes() {
        let mut store = new_store();
        put(&mut store, "k", "base");

        store.begin();
        put(&mut store, "k", "outer");
        store.begin();
        put(&mut store, "k", "inner");
        store.delete("k").unwrap();
        put(&mut store, "inner_only", "v");
        store.rollback().unwrap();

        assert_eq!(value_of(&store, "k").as_deref(), Some("outer"));
        assert_eq!(store.get("inner_only"), Ok(None));

        store.commit().unwrap();
        assert_eq!(value_of(&store, "k").as_deref(), Some("outer"));
        assert_eq!(version_of(&store, "k"), Some(2));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn three_levels_commit_fully_into_base() {
        let mut store = new_store();
        put(&mut store, "a", "base");
        put(&mut store, "b", "base");

        store.begin();
        put(&mut store, "a", "l1");
        store.begin();
        put(&mut store, "c", "l2");
        store.delete("b").unwrap();
        store.begin();
        put(&mut store, "a", "l3");
        put(&mut store, "b", "l3");

        assert_eq!(store.tx_depth(), 3);
        assert_eq!(version_of(&store, "a"), Some(3));
        assert_eq!(version_of(&store, "b"), Some(1));

        store.commit().unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 0);
        let entries: Vec<(String, String, u64)> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|entry| {
                (
                    entry.key,
                    String::from_utf8(entry.value).unwrap(),
                    entry.meta.version,
                )
            })
            .collect();
        assert_eq!(
            entries,
            vec![
                ("a".to_string(), "l3".to_string(), 3),
                ("b".to_string(), "l3".to_string(), 1),
                ("c".to_string(), "l2".to_string(), 1),
            ]
        );
    }

    #[test]
    fn three_levels_mixed_commit_and_rollback() {
        let mut store = new_store();
        put(&mut store, "k", "base");

        store.begin();
        put(&mut store, "l1", "v");
        store.begin();
        put(&mut store, "l2", "v");
        store.begin();
        put(&mut store, "l3", "v");
        store.delete("k").unwrap();

        store.commit().unwrap();
        assert_eq!(scanned_keys(&store, "", None), vec!["l1", "l2", "l3"]);

        store.rollback().unwrap();
        assert_eq!(scanned_keys(&store, "", None), vec!["k", "l1"]);

        store.commit().unwrap();
        assert_eq!(scanned_keys(&store, "", None), vec!["k", "l1"]);
        assert_eq!(store.tx_depth(), 0);
    }

    #[test]
    fn committed_delete_removes_key_from_base() {
        let mut store = new_store();
        put(&mut store, "k", "base");

        store.begin();
        store.begin();
        store.delete("k").unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.get("k"), Ok(None));
        assert!(store.is_empty());
        assert_eq!(put(&mut store, "k", "again").version, 1);
    }

    #[test]
    fn expired_base_key_is_absent_inside_transaction() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", "base", 10);
        store.begin();
        store.clock().advance(10);

        assert_eq!(store.delete("k"), Ok(false));
        assert_eq!(put(&mut store, "k", "tx").version, 1);
        store.commit().unwrap();

        assert_eq!(
            store.get("k").unwrap().unwrap().meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None
            }
        );
    }
}

mod clocks {
    use super::*;

    #[test]
    fn system_clock_reports_current_epoch_millis() {
        let clock = SystemClock;
        let first = clock.now_ms();
        let second = clock.now_ms();

        // 2020-01-01T00:00:00Z in milliseconds.
        assert!(first > 1_577_836_800_000);
        assert!(second >= first);
    }

    #[test]
    fn manual_clock_moves_only_when_told() {
        let clock = ManualClock::new(5);
        assert_eq!(clock.now_ms(), 5);

        clock.advance(10);
        assert_eq!(clock.now_ms(), 15);

        clock.set(3);
        assert_eq!(clock.now_ms(), 3);

        clock.set(u64::MAX - 1);
        clock.advance(10);
        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn store_works_with_system_clock() {
        let mut store = KvStore::new(SystemClock);

        let meta = store
            .set(
                "k",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(60_000),
                    ..SetOptions::default()
                },
            )
            .unwrap();

        assert!(meta.expires_at_ms.unwrap() > store.clock().now_ms());
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v".to_vec());
    }
}

mod errors {
    use super::*;

    #[test]
    fn display_messages_are_human_readable() {
        let cases = [
            (StoreError::EmptyKey, "key must not be empty"),
            (StoreError::NoActiveTransaction, "no active transaction"),
            (
                mismatch("k", 2, Some(3)),
                "version mismatch for key 'k': expected 2, found 3",
            ),
            (
                mismatch("k", 2, None),
                "version mismatch for key 'k': expected 2, but key does not exist",
            ),
            (
                StoreError::KeyAlreadyExists {
                    key: "k".to_string(),
                },
                "key 'k' already exists",
            ),
            (
                StoreError::KeyNotFound {
                    key: "k".to_string(),
                },
                "key 'k' not found",
            ),
        ];

        for (error, message) in cases {
            assert_eq!(error.to_string(), message);
        }
    }

    #[test]
    fn implements_std_error() {
        let error: Box<dyn std::error::Error> = Box::new(StoreError::EmptyKey);

        assert_eq!(error.to_string(), "key must not be empty");
    }
}
