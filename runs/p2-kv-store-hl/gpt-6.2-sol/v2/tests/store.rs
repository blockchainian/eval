use p2_kv_store::{Entry, Error, KvStore, WriteMetadata, WriteOptions};

mod entries {
    use super::*;

    #[test]
    fn writes_reads_overwrites_and_deletes_binary_values() {
        let mut store = KvStore::with_time(10);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("猫"), Ok(None));

        assert_eq!(
            store.put("猫", [0, 0xff, 0x80]),
            Ok(WriteMetadata {
                version: 1,
                expires_at_ms: None,
            })
        );
        assert_eq!(
            store.get("猫"),
            Ok(Some(Entry {
                key: "猫".into(),
                value: vec![0, 0xff, 0x80],
                version: 1,
                expires_at_ms: None,
            }))
        );

        assert_eq!(store.put("猫", []).unwrap().version, 2);
        assert_eq!(store.put("dog", []).unwrap().version, 1);
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());
        assert_eq!(store.delete("猫"), Ok(true));
        assert_eq!(store.delete("猫"), Ok(false));
        assert_eq!(store.get("猫"), Ok(None));
        assert_eq!(store.len(), 1);
        assert_eq!(store.put("猫", []).unwrap().version, 1);
        assert_eq!(store.delete("猫"), Ok(true));
        assert_eq!(store.delete("dog"), Ok(true));
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_empty_point_keys_before_any_precondition() {
        let mut store = KvStore::with_time(0);

        assert_eq!(store.get(""), Err(Error::EmptyKey));
        assert_eq!(store.put("", []), Err(Error::EmptyKey));
        assert_eq!(
            store.put_with_options(
                "",
                [],
                WriteOptions {
                    ttl_ms: Some(1),
                    only_if_absent: true,
                    only_if_present: true,
                    expected_version: Some(0),
                },
            ),
            Err(Error::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(Error::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(Error::EmptyKey));
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expires_at_the_exact_boundary_and_restarts_versions() {
        let mut store = KvStore::with_time(100);
        store.put("key", [1]).unwrap();
        assert_eq!(
            store.put_with_options(
                "key",
                [2],
                WriteOptions {
                    ttl_ms: Some(5),
                    ..WriteOptions::default()
                }
            ),
            Ok(WriteMetadata {
                version: 2,
                expires_at_ms: Some(105)
            })
        );

        let shared = &store;
        assert_eq!(shared.clock().advance(4), Some(104));
        assert_eq!(shared.get("key").unwrap().unwrap().value, [2]);
        assert_eq!(shared.len(), 1);
        assert!(shared.clock().set(105));
        assert_eq!(shared.get("key"), Ok(None));
        assert_eq!(shared.len(), 0);
        assert!(shared.is_empty());

        assert_eq!(store.delete("key"), Ok(false));
        assert_eq!(store.put("key", []).unwrap().version, 1);
        store.clock().set(u64::MAX);
        assert!(store.get("key").unwrap().is_some());
    }

    #[test]
    fn zero_ttl_expires_immediately_and_addition_saturates() {
        let mut store = KvStore::with_time(u64::MAX - 2);

        let immediate = store
            .put_with_options(
                "zero",
                [],
                WriteOptions {
                    ttl_ms: Some(0),
                    ..WriteOptions::default()
                },
            )
            .unwrap();
        let saturated = store
            .put_with_options(
                "saturated",
                [],
                WriteOptions {
                    ttl_ms: Some(5),
                    ..WriteOptions::default()
                },
            )
            .unwrap();

        assert_eq!(immediate.expires_at_ms, Some(u64::MAX - 2));
        assert_eq!(saturated.expires_at_ms, Some(u64::MAX));
        assert_eq!(store.get("zero"), Ok(None));
        assert_eq!(store.len(), 1);
        assert_eq!(store.clock().advance(5), Some(u64::MAX));
        assert_eq!(store.clock().now(), u64::MAX);
        assert!(store.is_empty());
        assert_eq!(store.cleanup_expired(), 2);
        assert_eq!(store.cleanup_expired(), 0);
        store.clock().set(u64::MAX - 3);
        assert!(store.scan_prefix("", None).is_empty());
    }

    #[test]
    fn cleanup_only_removes_expired_entries_in_the_current_scope() {
        let mut store = KvStore::with_time(100);
        let ttl = WriteOptions {
            ttl_ms: Some(5),
            ..WriteOptions::default()
        };
        store.put_with_options("base", [], ttl).unwrap();
        store.put("shared", [1]).unwrap();

        store.begin();
        store.put_with_options("parent", [], ttl).unwrap();
        store.begin();
        store.put_with_options("shared", [2], ttl).unwrap();
        store.put_with_options("child", [], ttl).unwrap();
        store.put("live", []).unwrap();
        store.clock().set(105);

        assert_eq!(store.cleanup_expired(), 2);
        assert_eq!(store.cleanup_expired(), 0);
        assert_eq!(store.get("shared"), Ok(None));
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        store.clock().set(104);
        assert_eq!(store.get("shared"), Ok(None));
        assert_eq!(store.get("child"), Ok(None));
        assert_eq!(store.len(), 3);

        store.commit().unwrap();
        assert_eq!(store.get("shared"), Ok(None));
        assert_eq!(store.len(), 3);
        store.rollback().unwrap();
        assert_eq!(store.get("shared").unwrap().unwrap().value, [1]);
        assert_eq!(store.get("parent"), Ok(None));
        assert_eq!(store.get("live"), Ok(None));

        store.clock().set(105);
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn system_clock_reports_unix_milliseconds() {
        use std::time::{SystemTime, UNIX_EPOCH};

        let before = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_millis();
        let store = KvStore::new();
        let now = u128::from(store.clock().now());
        let after = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_millis();

        assert!((before..=after).contains(&now));
        assert!(!store.clock().set(0));
        assert_eq!(store.clock().advance(1), None);
    }
}

mod conditions {
    use super::*;

    #[test]
    fn checks_preconditions_in_order_against_live_state() {
        let mut store = KvStore::with_time(10);
        let absent = WriteOptions {
            only_if_absent: true,
            ..WriteOptions::default()
        };
        let present = WriteOptions {
            only_if_present: true,
            ..WriteOptions::default()
        };
        let version = WriteOptions {
            expected_version: Some(1),
            ..WriteOptions::default()
        };
        let combined = WriteOptions {
            only_if_present: true,
            only_if_absent: true,
            ..version
        };

        for key in ["missing", "expired"] {
            if key == "expired" {
                store
                    .put_with_options(
                        key,
                        [],
                        WriteOptions {
                            ttl_ms: Some(0),
                            ..WriteOptions::default()
                        },
                    )
                    .unwrap();
            }

            for options in [present, combined] {
                assert_eq!(
                    store.put_with_options(key, [9], options),
                    Err(Error::KeyNotFound { key: key.into() })
                );
            }
            assert_eq!(
                store.put_with_options(key, [9], version),
                Err(Error::VersionMismatch {
                    key: key.into(),
                    expected: 1,
                    actual: None
                })
            );
            assert_eq!(store.get(key), Ok(None));
            assert_eq!(store.put_with_options(key, [1], absent).unwrap().version, 1);

            let original = store.get(key).unwrap();
            for options in [absent, combined] {
                assert_eq!(
                    store.put_with_options(key, [9], options),
                    Err(Error::KeyAlreadyExists { key: key.into() })
                );
            }
            assert_eq!(
                store.put_with_options(
                    key,
                    [9],
                    WriteOptions {
                        expected_version: Some(2),
                        ..present
                    }
                ),
                Err(Error::VersionMismatch {
                    key: key.into(),
                    expected: 2,
                    actual: Some(1)
                })
            );
            assert_eq!(store.get(key).unwrap(), original);

            assert_eq!(
                store.put_with_options(
                    key,
                    [2],
                    WriteOptions {
                        only_if_present: true,
                        ttl_ms: Some(7),
                        ..version
                    }
                ),
                Ok(WriteMetadata {
                    version: 2,
                    expires_at_ms: Some(17)
                })
            );
            assert_eq!(store.get(key).unwrap().unwrap().value, [2]);
        }

        store.put("unconditional", [1]).unwrap();
        assert_eq!(
            store
                .put_with_options("unconditional", [2], present)
                .unwrap()
                .version,
            2
        );
    }

    #[test]
    fn deletes_only_a_matching_live_version() {
        let mut store = KvStore::with_time(0);
        store
            .put_with_options(
                "expired",
                [],
                WriteOptions {
                    ttl_ms: Some(0),
                    ..WriteOptions::default()
                },
            )
            .unwrap();
        store.put("live", [1]).unwrap();
        store.put("live", [2]).unwrap();

        for key in ["missing", "expired"] {
            assert_eq!(
                store.delete_if_version(key, 1),
                Err(Error::VersionMismatch {
                    key: key.into(),
                    expected: 1,
                    actual: None
                })
            );
        }
        assert_eq!(
            store.delete_if_version("live", 1),
            Err(Error::VersionMismatch {
                key: "live".into(),
                expected: 1,
                actual: Some(2)
            })
        );
        assert_eq!(store.get("live").unwrap().unwrap().value, [2]);
        assert_eq!(store.delete_if_version("live", 2), Ok(true));
        assert!(store.is_empty());
    }

    #[test]
    fn displays_structured_errors_as_readable_messages() {
        let errors = [
            (Error::EmptyKey, "key must not be empty"),
            (Error::NoActiveTransaction, "no active transaction"),
            (
                Error::KeyAlreadyExists { key: "key".into() },
                "key \"key\" already exists",
            ),
            (
                Error::KeyNotFound { key: "key".into() },
                "key \"key\" not found",
            ),
            (
                Error::VersionMismatch {
                    key: "key".into(),
                    expected: 2,
                    actual: Some(1),
                },
                "version mismatch for key \"key\": expected 2, found 1",
            ),
            (
                Error::VersionMismatch {
                    key: "key".into(),
                    expected: 2,
                    actual: None,
                },
                "version mismatch for key \"key\": expected 2, but the key is absent",
            ),
        ];

        for (error, expected) in errors {
            let error: &dyn std::error::Error = &error;
            assert_eq!(error.to_string(), expected);
        }
    }
}

mod scans {
    use super::*;

    #[test]
    fn lists_live_keys_in_order_with_prefix_and_limit() {
        let mut store = KvStore::with_time(0);
        for key in ["b", "a猫", "ab", "a", "a/"] {
            store.put(key, [1]).unwrap();
        }
        store
            .put_with_options(
                "aa",
                [],
                WriteOptions {
                    ttl_ms: Some(0),
                    ..WriteOptions::default()
                },
            )
            .unwrap();

        let keys = |store: &KvStore, prefix, limit| {
            store
                .scan_prefix(prefix, limit)
                .into_iter()
                .map(|entry| entry.key)
                .collect::<Vec<_>>()
        };
        assert_eq!(keys(&store, "", None), ["a", "a/", "ab", "a猫", "b"]);
        assert_eq!(keys(&store, "a", Some(2)), ["a", "a/"]);
        assert_eq!(keys(&store, "a猫", None), ["a猫"]);
        assert!(keys(&store, "a", Some(0)).is_empty());
        assert!(keys(&store, "absent", None).is_empty());

        store.begin();
        store.delete("a/").unwrap();
        store.put("a", [2]).unwrap();
        store.put("a0", [3]).unwrap();
        store.begin();
        store.put("a", [4]).unwrap();
        store
            .put_with_options(
                "ab",
                [],
                WriteOptions {
                    ttl_ms: Some(0),
                    ..WriteOptions::default()
                },
            )
            .unwrap();

        let visible = store.scan_prefix("a", None);
        assert_eq!(keys(&store, "a", None), ["a", "a0", "a猫"]);
        assert_eq!(keys(&store, "a", Some(2)), ["a", "a0"]);
        assert_eq!(visible[0].version, 3);
        assert_eq!(visible[0].value, [4]);
        assert_eq!(store.len(), 4);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commits_single_transaction_and_reports_missing_transactions() {
        let mut store = KvStore::with_time(0);
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.commit(), Err(Error::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(Error::NoActiveTransaction));

        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        store.put("key", [1]).unwrap();
        assert_eq!(store.get("key").unwrap().unwrap().value, [1]);

        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().value, [1]);
    }

    #[test]
    fn inner_commit_is_discarded_by_outer_rollback() {
        let mut store = KvStore::with_time(0);
        store.put("key", [1]).unwrap();
        store.begin();
        store.put("key", [2]).unwrap();
        store.begin();

        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("key").unwrap().unwrap().value, [2]);
        assert_eq!(store.delete_if_version("key", 2), Ok(true));
        assert!(store.is_empty());
        store.put("other", []).unwrap();
        store.commit().unwrap();

        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("key"), Ok(None));
        assert!(store.get("other").unwrap().is_some());
        store.rollback().unwrap();

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().value, [1]);
        assert_eq!(store.get("other"), Ok(None));
    }

    #[test]
    fn inner_rollback_restores_the_parent_before_outer_commit() {
        let mut store = KvStore::with_time(0);
        store.put("key", [1]).unwrap();
        store.begin();
        store.delete("key").unwrap();
        store.put("kept", []).unwrap();
        store.begin();

        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.put("key", [2]).unwrap().version, 1);
        assert_eq!(store.delete("kept"), Ok(true));
        store.rollback().unwrap();

        assert_eq!(store.get("key"), Ok(None));
        assert!(store.get("kept").unwrap().is_some());
        store.commit().unwrap();
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn commits_all_three_levels_and_keeps_deletions() {
        let mut store = KvStore::with_time(0);
        store.put("removed", []).unwrap();

        for depth in 1..=3 {
            store.begin();
            assert_eq!(store.transaction_depth(), depth);
            assert_eq!(
                store.put("updated", [depth as u8]).unwrap().version,
                depth as u64
            );
        }
        store.delete("removed").unwrap();

        for depth in (0..3).rev() {
            store.commit().unwrap();
            assert_eq!(store.transaction_depth(), depth);
            assert_eq!(store.get("removed"), Ok(None));
            assert_eq!(store.get("updated").unwrap().unwrap().value, [3]);
        }

        assert_eq!(store.len(), 1);
    }
}
