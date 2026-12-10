use p2_kv_store::{Entry, KvError, KvStore, WriteMetadata, WriteOptions};

mod entries {
    use super::*;

    #[test]
    fn writes_reads_overwrites_and_deletes_bytes() {
        let mut store = KvStore::with_time(0);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("雪"), Ok(None));
        assert_eq!(store.delete("雪"), Ok(false));

        assert_eq!(
            store.put("雪", [0, 255, 42]),
            Ok(WriteMetadata {
                version: 1,
                expires_at_ms: None
            })
        );
        assert_eq!(
            store.get("雪"),
            Ok(Some(Entry {
                key: "雪".into(),
                value: vec![0, 255, 42],
                version: 1,
                expires_at_ms: None,
            }))
        );
        assert_eq!(store.put("other", []).unwrap().version, 1);
        assert_eq!(store.put("雪", b"new").unwrap().version, 2);
        assert_eq!(store.get("雪").unwrap().unwrap().value, b"new");
        assert_eq!(store.len(), 2);

        assert_eq!(store.delete("雪"), Ok(true));
        assert_eq!(store.get("雪"), Ok(None));
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
        assert_eq!(store.put("雪", b"again").unwrap().version, 1);
        assert_eq!(store.delete("雪"), Ok(true));
        assert_eq!(store.delete("other"), Ok(true));
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_empty_keys_before_preconditions() {
        let mut store = KvStore::with_time(0);
        assert_eq!(store.get(""), Err(KvError::EmptyKey));
        assert_eq!(store.put("", []), Err(KvError::EmptyKey));
        assert_eq!(
            store.put_with_options(
                "",
                [],
                WriteOptions {
                    only_if_absent: true,
                    only_if_present: true,
                    expected_version: Some(1),
                    ttl_ms: Some(10),
                }
            ),
            Err(KvError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(KvError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expires_at_the_boundary_and_resets_versions() {
        let mut store = KvStore::with_time(100);
        assert_eq!(
            store.put_with_options(
                "key",
                b"temporary",
                WriteOptions {
                    ttl_ms: Some(10),
                    ..WriteOptions::default()
                }
            ),
            Ok(WriteMetadata {
                version: 1,
                expires_at_ms: Some(110)
            })
        );

        let view = &store;
        assert_eq!(view.now_ms(), 100);
        assert_eq!(view.advance_time(9), 109);
        assert_eq!(view.get("key").unwrap().unwrap().expires_at_ms, Some(110));
        assert_eq!(view.len(), 1);

        view.set_time(110);
        assert_eq!(view.get("key"), Ok(None));
        assert!(view.is_empty());
        assert_eq!(store.delete("key"), Ok(false));
        assert_eq!(store.put("key", b"permanent").unwrap().version, 1);
        assert_eq!(store.get("key").unwrap().unwrap().expires_at_ms, None);
    }

    #[test]
    fn handles_zero_ttl_saturation_and_base_cleanup() {
        let mut store = KvStore::with_time(u64::MAX - 1);
        assert_eq!(
            store
                .put_with_options(
                    "instant",
                    [],
                    WriteOptions {
                        ttl_ms: Some(0),
                        ..WriteOptions::default()
                    }
                )
                .unwrap()
                .expires_at_ms,
            Some(u64::MAX - 1)
        );
        assert_eq!(
            store
                .put_with_options(
                    "later",
                    [],
                    WriteOptions {
                        ttl_ms: Some(10),
                        ..WriteOptions::default()
                    }
                )
                .unwrap()
                .expires_at_ms,
            Some(u64::MAX)
        );
        store.put("permanent", []).unwrap();
        assert_eq!(store.get("instant"), Ok(None));
        assert_eq!(store.len(), 2);
        assert_eq!(store.advance_time(10), u64::MAX);
        assert_eq!(store.cleanup_expired(), 2);
        assert_eq!(store.cleanup_expired(), 0);

        store.set_time(0);
        assert_eq!(store.len(), 1);
        assert!(store.get("permanent").unwrap().is_some());
    }

    #[test]
    fn cleanup_removes_only_innermost_entries_and_preserves_shadowing() {
        let mut store = KvStore::with_time(10);
        let ttl = WriteOptions {
            ttl_ms: Some(5),
            ..WriteOptions::default()
        };
        store.put("shadow", b"base").unwrap();
        store.put_with_options("base-expired", [], ttl).unwrap();

        store.begin();
        store.put("shadow", b"parent").unwrap();
        store.put_with_options("parent-expired", [], ttl).unwrap();
        store.begin();
        store.put_with_options("shadow", b"child", ttl).unwrap();
        store.put_with_options("child-expired", [], ttl).unwrap();
        store.set_time(15);

        assert!(store.is_empty());
        assert_eq!(store.cleanup_expired(), 2);
        assert_eq!(store.cleanup_expired(), 0);
        assert_eq!(store.get("shadow"), Ok(None));
        store.set_time(10);
        assert_eq!(store.get("shadow"), Ok(None));
        assert_eq!(store.get("child-expired"), Ok(None));
        assert_eq!(store.len(), 2);

        store.commit().unwrap();
        assert_eq!(store.get("shadow"), Ok(None));
        store.set_time(15);
        assert_eq!(store.cleanup_expired(), 1);
        store.rollback().unwrap();
        assert_eq!(store.get("shadow").unwrap().unwrap().value, b"base");
        assert_eq!(store.cleanup_expired(), 1);
    }
}

mod conditions {
    use super::*;

    #[test]
    fn checks_write_preconditions_in_order_and_preserves_failed_state() {
        let mut store = KvStore::with_time(20);
        let combined = WriteOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(99),
            ttl_ms: Some(5),
        };
        let key = "key";
        let missing = KvError::KeyNotFound { key: key.into() };
        let exists = KvError::KeyAlreadyExists { key: key.into() };

        assert_eq!(
            store.put_with_options(key, [], combined),
            Err(missing.clone())
        );
        assert_eq!(store.get(key), Ok(None));
        let absent = WriteOptions {
            only_if_absent: true,
            ttl_ms: Some(5),
            ..WriteOptions::default()
        };
        assert_eq!(
            store
                .put_with_options(key, b"first", absent)
                .unwrap()
                .version,
            1
        );
        let original = store.get(key).unwrap();
        assert_eq!(
            store.put_with_options(key, [], combined),
            Err(exists.clone())
        );
        assert_eq!(store.put_with_options(key, [], absent), Err(exists));

        let present = WriteOptions {
            only_if_present: true,
            expected_version: Some(99),
            ttl_ms: Some(10),
            ..WriteOptions::default()
        };
        assert_eq!(
            store.put_with_options(key, [], present),
            Err(KvError::VersionMismatch {
                key: key.into(),
                expected: 99,
                actual: Some(1)
            })
        );
        assert_eq!(store.get(key).unwrap(), original);
        assert_eq!(
            store.put_with_options(
                key,
                b"second",
                WriteOptions {
                    expected_version: Some(1),
                    ..present
                }
            ),
            Ok(WriteMetadata {
                version: 2,
                expires_at_ms: Some(30)
            })
        );
        assert_eq!(
            store
                .put_with_options(
                    key,
                    b"third",
                    WriteOptions {
                        only_if_present: true,
                        ttl_ms: Some(10),
                        ..WriteOptions::default()
                    }
                )
                .unwrap()
                .version,
            3
        );

        store.set_time(30);
        assert_eq!(store.put_with_options(key, [], present), Err(missing));
        for missing_key in [key, "never written"] {
            assert_eq!(
                store.put_with_options(
                    missing_key,
                    [],
                    WriteOptions {
                        expected_version: Some(3),
                        ..WriteOptions::default()
                    }
                ),
                Err(KvError::VersionMismatch {
                    key: missing_key.into(),
                    expected: 3,
                    actual: None,
                })
            );
        }
        assert!(store.is_empty());
        assert_eq!(
            store
                .put_with_options(key, b"again", absent)
                .unwrap()
                .version,
            1
        );
    }

    #[test]
    fn conditionally_deletes_only_the_matching_live_version() {
        let mut store = KvStore::with_time(0);
        let key = "key";
        assert_eq!(
            store.delete_if_version(key, 1),
            Err(KvError::VersionMismatch {
                key: key.into(),
                expected: 1,
                actual: None
            })
        );
        store
            .put_with_options(
                key,
                [],
                WriteOptions {
                    ttl_ms: Some(1),
                    ..WriteOptions::default()
                },
            )
            .unwrap();
        assert_eq!(
            store.delete_if_version(key, 2),
            Err(KvError::VersionMismatch {
                key: key.into(),
                expected: 2,
                actual: Some(1)
            })
        );
        assert_eq!(store.len(), 1);
        store.advance_time(1);
        assert_eq!(
            store.delete_if_version(key, 1),
            Err(KvError::VersionMismatch {
                key: key.into(),
                expected: 1,
                actual: None
            })
        );
        store.put(key, []).unwrap();
        assert_eq!(store.delete_if_version(key, 1), Ok(true));
        assert!(store.is_empty());
    }
}

mod scans {
    use super::*;

    #[test]
    fn scans_live_keys_in_order_across_scopes_with_limits() {
        let mut store = KvStore::with_time(0);
        for key in ["雪", "ab", "aa", "a", "b", "z"] {
            store.put(key, key.as_bytes()).unwrap();
        }
        store
            .put_with_options(
                "ac",
                [],
                WriteOptions {
                    ttl_ms: Some(1),
                    ..WriteOptions::default()
                },
            )
            .unwrap();
        store.advance_time(1);

        store.begin();
        assert_eq!(store.delete("ab"), Ok(true));
        store.put("aa", b"updated").unwrap();
        store.put("ad", []).unwrap();

        store.begin();
        store.put("a0", []).unwrap();
        store
            .put_with_options(
                "a",
                [],
                WriteOptions {
                    ttl_ms: Some(0),
                    ..WriteOptions::default()
                },
            )
            .unwrap();

        let all = store.scan_prefix("", None);
        let keys: Vec<_> = all.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, ["a0", "aa", "ad", "b", "z", "雪"]);
        assert_eq!(store.len(), keys.len());
        assert_eq!(all[1].value, b"updated");
        assert_eq!(all[1].version, 2);

        let limited: Vec<_> = store
            .scan_prefix("a", Some(2))
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(limited, ["a0", "aa"]);
        assert!(store.scan_prefix("a", Some(0)).is_empty());
        assert!(store.scan_prefix("missing", None).is_empty());
        assert_eq!(store.scan_prefix("雪", None)[0].key, "雪");
    }
}

mod transactions {
    use super::*;

    #[test]
    fn rolls_back_an_inner_commit_with_its_parent() {
        let mut store = KvStore::with_time(0);
        store.put("base", b"base").unwrap();
        assert_eq!(store.transaction_depth(), 0);

        store.begin();
        store.put("parent", b"parent").unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("parent").unwrap().unwrap().value, b"parent");
        assert_eq!(store.delete_if_version("base", 1), Ok(true));
        store.put("child", b"child").unwrap();
        store.commit().unwrap();

        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("base"), Ok(None));
        assert_eq!(store.get("child").unwrap().unwrap().value, b"child");
        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("base").unwrap().unwrap().version, 1);
        assert_eq!(store.get("parent"), Ok(None));
        assert_eq!(store.get("child"), Ok(None));
    }

    #[test]
    fn rolls_back_the_innermost_scope_then_commits_its_ancestors() {
        let mut store = KvStore::with_time(0);
        store.put("remove", []).unwrap();
        store.put("keep", b"base").unwrap();

        store.begin();
        store.delete("remove").unwrap();
        store.begin();
        assert_eq!(store.put("keep", b"middle").unwrap().version, 2);
        store.begin();
        assert_eq!(store.transaction_depth(), 3);
        assert_eq!(store.put("keep", b"inner").unwrap().version, 3);
        assert_eq!(store.put("remove", []).unwrap().version, 1);
        store.rollback().unwrap();

        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("keep").unwrap().unwrap().value, b"middle");
        assert_eq!(store.get("remove"), Ok(None));
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("keep").unwrap().unwrap().version, 2);
        assert_eq!(store.get("remove"), Ok(None));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn fully_commits_arbitrary_depth() {
        let mut store = KvStore::with_time(0);
        for depth in 1..=1024 {
            store.begin();
            assert_eq!(store.transaction_depth(), depth);
            assert_eq!(store.put("key", []).unwrap().version, depth as u64);
        }

        for _ in 0..1024 {
            store.commit().unwrap();
        }

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().version, 1024);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn reports_missing_transactions() {
        let mut store = KvStore::with_time(0);
        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.transaction_depth(), 0);
    }
}

mod clock_and_errors {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn reads_system_time_in_epoch_milliseconds() {
        let before = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_millis();
        let now = u128::from(KvStore::new().now_ms());
        let after = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_millis();
        assert!((before..=after).contains(&now));
    }

    #[test]
    fn formats_structured_errors() {
        let errors = [
            (KvError::EmptyKey, "key must not be empty"),
            (KvError::NoActiveTransaction, "no active transaction"),
            (
                KvError::KeyAlreadyExists { key: "a".into() },
                "key \"a\" already exists",
            ),
            (
                KvError::KeyNotFound { key: "a".into() },
                "key \"a\" not found",
            ),
            (
                KvError::VersionMismatch {
                    key: "a".into(),
                    expected: 2,
                    actual: Some(1),
                },
                "version mismatch for key \"a\": expected 2, found 1",
            ),
            (
                KvError::VersionMismatch {
                    key: "a".into(),
                    expected: 2,
                    actual: None,
                },
                "version mismatch for key \"a\": expected 2, key is absent",
            ),
        ];
        for (error, expected) in errors {
            let error: &dyn std::error::Error = &error;
            assert_eq!(error.to_string(), expected);
        }
    }
}
