use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

fn write(store: &mut KvStore<ManualClock>, key: &str, value: &[u8]) -> EntryMeta {
    store
        .set(key, value.to_vec(), SetOptions::default())
        .unwrap()
}

fn write_with_ttl(
    store: &mut KvStore<ManualClock>,
    key: &str,
    value: &[u8],
    ttl_ms: u64,
) -> EntryMeta {
    store
        .set(
            key,
            value.to_vec(),
            SetOptions {
                ttl_ms: Some(ttl_ms),
                ..SetOptions::default()
            },
        )
        .unwrap()
}

fn read(store: &KvStore<ManualClock>, key: &str) -> Option<Vec<u8>> {
    store.get(key).unwrap().map(|entry| entry.value)
}

mod entries {
    use super::*;

    #[test]
    fn creates_overwrites_deletes_and_recreates_entries() {
        let mut store = KvStore::new(ManualClock::new(0));
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.delete("key"), Ok(false));

        let value = [0, 255, 128];
        let meta = write(&mut store, "key", &value);
        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None
            }
        );
        assert_eq!(
            store.get("key"),
            Ok(Some(Entry {
                key: "key".into(),
                value: value.to_vec(),
                meta
            }))
        );
        assert!(!store.is_empty());
        assert_eq!(store.len(), 1);

        assert_eq!(write(&mut store, "key", b"").version, 2);
        assert_eq!(read(&store, "key"), Some(vec![]));
        assert_eq!(store.len(), 1);
        assert_eq!(write(&mut store, "other", b"other").version, 1);
        assert_eq!(store.len(), 2);

        assert_eq!(store.delete("key"), Ok(true));
        assert_eq!(store.delete("key"), Ok(false));
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(write(&mut store, "key", b"new").version, 1);
        assert_eq!(store.delete("other"), Ok(true));
        assert_eq!(store.delete("key"), Ok(true));
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_empty_keys_before_other_conditions() {
        let mut store = KvStore::new(ManualClock::new(0));
        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set(
                "",
                vec![],
                SetOptions {
                    expected_version: Some(1),
                    only_if_absent: true,
                    only_if_present: true,
                    ..SetOptions::default()
                },
            ),
            Err(StoreError::EmptyKey)
        );
        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(write(&mut store, " ", b"space").version, 1);
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expires_at_the_boundary_and_resets_versions() {
        let mut store = KvStore::new(ManualClock::new(100));
        assert_eq!(
            write_with_ttl(&mut store, "session", b"first", 20),
            EntryMeta {
                version: 1,
                expires_at_ms: Some(120)
            }
        );
        assert_eq!(
            write_with_ttl(&mut store, "session", b"newer", 10),
            EntryMeta {
                version: 2,
                expires_at_ms: Some(110)
            }
        );
        store.clock().advance(9);
        assert_eq!(read(&store, "session"), Some(b"newer".to_vec()));

        store.clock().advance(1);
        assert_eq!(store.get("session"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("session"), Ok(false));
        assert_eq!(
            write(&mut store, "session", b"permanent"),
            EntryMeta {
                version: 1,
                expires_at_ms: None
            }
        );

        write_with_ttl(&mut store, "renewed", b"temporary", 1);
        assert_eq!(
            write(&mut store, "renewed", b"permanent"),
            EntryMeta {
                version: 2,
                expires_at_ms: None
            }
        );
        assert_eq!(
            write_with_ttl(&mut store, "instant", b"gone", 0).expires_at_ms,
            Some(110)
        );
        assert_eq!(store.get("instant"), Ok(None));
        assert_eq!(store.len(), 2);
        store.clock().set(u64::MAX);
        assert_eq!(store.len(), 2);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(read(&store, "renewed"), Some(b"permanent".to_vec()));
    }

    #[test]
    fn saturates_deadlines_and_clock_advances() {
        let mut store = KvStore::new(ManualClock::new(u64::MAX - 5));
        assert_eq!(
            write_with_ttl(&mut store, "session", b"live", 10).expires_at_ms,
            Some(u64::MAX)
        );
        store.clock().advance(4);
        assert_eq!(store.clock().now_ms(), u64::MAX - 1);
        assert_eq!(store.len(), 1);
        store.clock().advance(10);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert!(store.is_empty());
        assert_eq!(store.purge_expired(), 1);

        store.clock().set(0);
        assert_eq!(store.clock().now_ms(), 0);
        assert_eq!(store.get("session"), Ok(None));
    }

    #[test]
    fn purges_only_the_innermost_layer_and_preserves_tombstones() {
        let mut store = KvStore::new(ManualClock::new(0));
        write_with_ttl(&mut store, "base-expired", b"base", 1);
        write(&mut store, "deleted", b"base");
        write(&mut store, "shadowed", b"base");
        store.begin();
        write_with_ttl(&mut store, "parent-expired", b"parent", 1);
        write(&mut store, "shadowed", b"parent");
        store.begin();
        write_with_ttl(&mut store, "child-expired", b"child", 1);
        write_with_ttl(&mut store, "shadowed", b"child", 1);
        assert_eq!(store.delete("deleted"), Ok(true));
        write(&mut store, "child-live", b"child");

        store.clock().advance(1);
        assert_eq!(store.get("shadowed"), Ok(None));
        assert_eq!(store.len(), 1);
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(read(&store, "shadowed"), Some(b"parent".to_vec()));
        assert_eq!(store.get("deleted"), Ok(None));
        assert_eq!(read(&store, "child-live"), Some(b"child".to_vec()));
        assert_eq!(store.len(), 2);

        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.get("deleted"), Ok(None));
        assert_eq!(store.len(), 2);
    }
}

mod conditions {
    use super::*;

    #[test]
    fn evaluates_set_conditions_in_order_against_live_state() {
        for (state, original_version) in [("absent", None), ("live", Some(2)), ("expired", None)] {
            for only_if_absent in [false, true] {
                for only_if_present in [false, true] {
                    for expected_version in [None, Some(1), Some(2)] {
                        let mut store = KvStore::new(ManualClock::new(0));
                        match state {
                            "live" => {
                                write(&mut store, "key", b"original");
                                write_with_ttl(&mut store, "key", b"before", 10);
                            }
                            "expired" => {
                                write_with_ttl(&mut store, "key", b"expired", 0);
                            }
                            _ => {}
                        }
                        let before = store.get("key").unwrap();
                        let options = SetOptions {
                            expected_version,
                            only_if_absent,
                            only_if_present,
                            ttl_ms: None,
                        };
                        let expected = match (original_version, expected_version) {
                            (Some(_), _) if only_if_absent => {
                                Err(StoreError::KeyAlreadyExists { key: "key".into() })
                            }
                            (None, _) if only_if_present => {
                                Err(StoreError::KeyNotFound { key: "key".into() })
                            }
                            (actual, Some(expected)) if actual != Some(expected) => {
                                Err(StoreError::VersionMismatch {
                                    key: "key".into(),
                                    expected,
                                    actual,
                                })
                            }
                            (actual, _) => Ok(EntryMeta {
                                version: actual.unwrap_or(0) + 1,
                                expires_at_ms: None,
                            }),
                        };

                        let result = store.set("key", b"after".to_vec(), options.clone());
                        assert_eq!(result, expected, "{state}, {options:?}");
                        match result {
                            Ok(meta) => assert_eq!(
                                store.get("key").unwrap(),
                                Some(Entry {
                                    key: "key".into(),
                                    value: b"after".to_vec(),
                                    meta
                                })
                            ),
                            Err(_) => {
                                assert_eq!(store.get("key").unwrap(), before);
                                assert_eq!(store.purge_expired(), usize::from(state == "expired"));
                            }
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn requires_a_matching_live_version_to_delete() {
        let mut store = KvStore::new(ManualClock::new(0));
        write(&mut store, "live", b"first");
        write(&mut store, "live", b"second");
        write_with_ttl(&mut store, "expired", b"gone", 0);

        for (key, actual) in [("live", Some(2)), ("absent", None), ("expired", None)] {
            let before = store.get(key).unwrap();
            assert_eq!(
                store.delete_if_version(key, 1),
                Err(StoreError::VersionMismatch {
                    key: key.into(),
                    expected: 1,
                    actual
                })
            );
            assert_eq!(store.get(key).unwrap(), before);
        }

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.delete_if_version("live", 2), Ok(true));
        assert_eq!(store.get("live"), Ok(None));
        assert!(store.is_empty());
    }
}

mod scans {
    use super::*;

    #[test]
    fn scans_the_ordered_visible_view_and_applies_limits() {
        let mut store = KvStore::new(ManualClock::new(0));
        for key in ["pre/é", "pre/z", "pre/c", "pre", "other"] {
            write(&mut store, key, b"base");
        }
        write_with_ttl(&mut store, "pre/a", b"expired", 0);
        store.begin();
        write(&mut store, "pre/b", b"parent");
        write(&mut store, "pre/c", b"parent");
        assert_eq!(store.delete("pre/é"), Ok(true));
        store.begin();
        let meta = write(&mut store, "pre/c", b"child");
        assert_eq!(meta.version, 3);
        assert_eq!(store.delete("pre/z"), Ok(true));
        write(&mut store, "pre/β", b"child");

        for (prefix, limit, expected) in [
            ("", None, &["other", "pre", "pre/b", "pre/c", "pre/β"][..]),
            ("pre/", None, &["pre/b", "pre/c", "pre/β"][..]),
            ("pre/", Some(2), &["pre/b", "pre/c"][..]),
            ("pre/", Some(10), &["pre/b", "pre/c", "pre/β"][..]),
            ("pre/", Some(0), &[][..]),
            ("pre/β", None, &["pre/β"][..]),
            ("missing", None, &[][..]),
        ] {
            let entries = store.scan_prefix(prefix, limit);
            let keys: Vec<_> = entries.iter().map(|entry| entry.key.as_str()).collect();
            assert_eq!(keys, expected, "{prefix:?}, {limit:?}");
            for entry in entries {
                assert_eq!(store.get(&entry.key), Ok(Some(entry.clone())));
            }
        }
        assert_eq!(store.len(), 5);
        let entries = store.scan_prefix("pre/c", None);
        assert_eq!(
            entries,
            [Entry {
                key: "pre/c".into(),
                value: b"child".to_vec(),
                meta
            }]
        );
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commits_and_rolls_back_single_transactions() {
        let mut store = KvStore::new(ManualClock::new(0));
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        write(&mut store, "base", b"initial");

        for commit in [false, true] {
            store.begin();
            assert_eq!(store.tx_depth(), 1);
            assert_eq!(store.delete_if_version("base", 1), Ok(true));
            assert_eq!(store.delete("base"), Ok(false));
            assert!(store.is_empty());
            write(&mut store, "new", b"transaction");
            assert_eq!(read(&store, "new"), Some(b"transaction".to_vec()));
            assert_eq!(store.len(), 1);

            if commit {
                store.commit().unwrap();
                assert_eq!(store.get("base"), Ok(None));
                assert_eq!(read(&store, "new"), Some(b"transaction".to_vec()));
            } else {
                store.rollback().unwrap();
                assert_eq!(read(&store, "base"), Some(b"initial".to_vec()));
                assert_eq!(store.get("new"), Ok(None));
            }
            assert_eq!(store.tx_depth(), 0);
        }
    }

    #[test]
    fn resolves_inner_commit_and_rollback_independently_of_outer_choice() {
        for (commit_inner, commit_outer) in [(true, false), (false, true)] {
            let mut store = KvStore::new(ManualClock::new(0));
            write(&mut store, "key", b"base");
            store.begin();
            assert_eq!(write(&mut store, "key", b"parent").version, 2);
            write(&mut store, "parent-only", b"parent");
            store.begin();
            assert_eq!(store.tx_depth(), 2);
            assert_eq!(
                store.delete_if_version("key", 1),
                Err(StoreError::VersionMismatch {
                    key: "key".into(),
                    expected: 1,
                    actual: Some(2)
                })
            );
            assert_eq!(store.delete_if_version("key", 2), Ok(true));
            assert_eq!(store.get("key"), Ok(None));
            assert_eq!(
                store
                    .set(
                        "key",
                        b"child".to_vec(),
                        SetOptions {
                            only_if_absent: true,
                            ..SetOptions::default()
                        }
                    )
                    .unwrap()
                    .version,
                1
            );
            write(&mut store, "child-only", b"child");

            if commit_inner {
                store.commit().unwrap();
                assert_eq!(read(&store, "key"), Some(b"child".to_vec()));
                assert_eq!(read(&store, "child-only"), Some(b"child".to_vec()));
            } else {
                store.rollback().unwrap();
                assert_eq!(read(&store, "key"), Some(b"parent".to_vec()));
                assert_eq!(store.get("child-only"), Ok(None));
            }
            assert_eq!(store.tx_depth(), 1);

            if commit_outer {
                store.commit().unwrap();
                assert_eq!(read(&store, "key"), Some(b"parent".to_vec()));
                assert_eq!(read(&store, "parent-only"), Some(b"parent".to_vec()));
            } else {
                store.rollback().unwrap();
                assert_eq!(read(&store, "key"), Some(b"base".to_vec()));
                assert_eq!(store.get("parent-only"), Ok(None));
            }
            assert_eq!(store.tx_depth(), 0);
            assert_eq!(store.get("child-only"), Ok(None));
        }
    }

    #[test]
    fn fully_commits_three_layers_of_writes_deletes_and_expired_entries() {
        let mut store = KvStore::new(ManualClock::new(0));
        write(&mut store, "updated", b"base");
        write(&mut store, "deleted", b"base");
        write(&mut store, "expired", b"base");
        for depth in 1..=3 {
            store.begin();
            assert_eq!(store.tx_depth(), depth);
            assert_eq!(
                write(&mut store, "updated", &[depth as u8]).version,
                depth as u64 + 1
            );
            write(&mut store, &format!("layer/{depth}"), b"new");
        }
        assert_eq!(store.delete("deleted"), Ok(true));
        write_with_ttl(&mut store, "expired", b"nested", 1);
        store.clock().advance(1);

        for depth in (0..3).rev() {
            store.commit().unwrap();
            assert_eq!(store.tx_depth(), depth);
            assert_eq!(read(&store, "updated"), Some(vec![3]));
            assert_eq!(store.get("deleted"), Ok(None));
            assert_eq!(store.get("expired"), Ok(None));
            assert_eq!(store.scan_prefix("layer/", None).len(), 3);
            assert_eq!(store.len(), 4);
        }
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("expired"), Ok(None));
    }
}

mod public_types {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn reads_unix_epoch_milliseconds_from_the_system_clock() {
        let epoch_ms = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        };
        let before = epoch_ms();
        let actual = u128::from(SystemClock.now_ms());
        let after = epoch_ms();
        assert!((before.min(after)..=before.max(after)).contains(&actual));
    }

    #[test]
    fn displays_distinct_errors_with_relevant_details() {
        let errors = [
            (StoreError::EmptyKey, &["empty", "key"][..]),
            (StoreError::NoActiveTransaction, &["transaction"][..]),
            (
                StoreError::KeyAlreadyExists {
                    key: "sample".into(),
                },
                &["sample", "exist"][..],
            ),
            (
                StoreError::KeyNotFound {
                    key: "sample".into(),
                },
                &["sample"][..],
            ),
            (
                StoreError::VersionMismatch {
                    key: "sample".into(),
                    expected: 17,
                    actual: None,
                },
                &["sample", "version", "17"][..],
            ),
            (
                StoreError::VersionMismatch {
                    key: "sample".into(),
                    expected: 17,
                    actual: Some(42),
                },
                &["sample", "version", "17", "42"][..],
            ),
        ];
        let mut messages = std::collections::BTreeSet::new();
        for (error, fragments) in errors {
            let error: &dyn std::error::Error = &error;
            let message = error.to_string();
            for fragment in fragments {
                assert!(message.to_lowercase().contains(fragment), "{message:?}");
            }
            assert!(messages.insert(message));
        }
    }
}
