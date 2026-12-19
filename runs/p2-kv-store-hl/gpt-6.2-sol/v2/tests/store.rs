use p2_kv_store::{KvStore, StoreError, WriteOptions};

mod entries {
    use super::*;

    #[test]
    fn write_overwrite_delete_and_recreate() {
        let mut store = KvStore::with_time(10);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert!(store.get("empty").unwrap().is_none());
        assert!(!store.delete("empty").unwrap());

        let value = [0, 255, 128, b'a', 0];
        let first = store.put("κey", value.to_vec()).unwrap();
        assert_eq!((first.version, first.expires_at), (1, None));
        let entry = store.get("κey").unwrap().unwrap();
        assert_eq!(entry.key, "κey");
        assert_eq!(entry.value, value);
        assert_eq!((entry.version, entry.expires_at), (1, None));

        assert_eq!(store.put("other", Vec::new()).unwrap().version, 1);
        let second = store.put("κey", vec![42]).unwrap();
        assert_eq!((second.version, second.expires_at), (2, None));
        assert_eq!(store.get("κey").unwrap().unwrap().value, [42]);
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        assert!(store.delete("κey").unwrap());
        assert!(!store.delete("κey").unwrap());
        assert!(store.get("κey").unwrap().is_none());
        assert_eq!(store.len(), 1);
        assert_eq!(store.put("κey", vec![3]).unwrap().version, 1);
        assert!(store.delete("other").unwrap());
        assert!(store.delete("κey").unwrap());
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn reject_empty_point_keys_before_preconditions() {
        let mut store = KvStore::with_time(0);
        let options = WriteOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(0),
            ttl_ms: Some(0),
        };

        assert!(matches!(store.get(""), Err(StoreError::EmptyKey)));
        assert!(matches!(store.put("", vec![1]), Err(StoreError::EmptyKey)));
        assert!(matches!(
            store.put_with_options("", vec![1], options),
            Err(StoreError::EmptyKey)
        ));
        assert!(matches!(store.delete(""), Err(StoreError::EmptyKey)));
        assert!(matches!(
            store.delete_if_version("", 0),
            Err(StoreError::EmptyKey)
        ));
        assert!(store.is_empty());
    }
}

mod conditions {
    use super::*;

    fn mismatch(expected: u64, actual: Option<u64>) -> StoreError {
        StoreError::VersionMismatch {
            key: "key".to_owned(),
            expected,
            actual,
        }
    }

    #[test]
    fn enforce_write_preconditions_in_order_for_each_key_state() {
        let exists = || StoreError::KeyAlreadyExists {
            key: "key".to_owned(),
        };
        let not_found = || StoreError::KeyNotFound {
            key: "key".to_owned(),
        };
        let cases = [
            (true, false, None, Err(exists()), Ok(1)),
            (false, true, None, Ok(3), Err(not_found())),
            (false, false, Some(2), Ok(3), Err(mismatch(2, None))),
            (
                false,
                false,
                Some(1),
                Err(mismatch(1, Some(2))),
                Err(mismatch(1, None)),
            ),
            (true, false, Some(1), Err(exists()), Err(mismatch(1, None))),
            (
                false,
                true,
                Some(1),
                Err(mismatch(1, Some(2))),
                Err(not_found()),
            ),
            (false, true, Some(2), Ok(3), Err(not_found())),
            (true, true, Some(1), Err(exists()), Err(not_found())),
        ];

        for (only_if_absent, only_if_present, expected_version, live, absent) in cases {
            for (initial_ttl, expected) in [(Some(40), &live), (None, &absent), (Some(10), &absent)]
            {
                let mut store = KvStore::with_time(90);
                if let Some(ttl_ms) = initial_ttl {
                    store.put("key", vec![5]).unwrap();
                    let original = store
                        .put_with_options(
                            "key",
                            vec![6],
                            WriteOptions {
                                ttl_ms: Some(ttl_ms),
                                ..WriteOptions::default()
                            },
                        )
                        .unwrap();
                    assert_eq!(original.version, 2);
                }
                store.set_time(100);
                let options = WriteOptions {
                    ttl_ms: Some(20),
                    only_if_absent,
                    only_if_present,
                    expected_version,
                };

                let result = store.put_with_options("key", vec![7], options);
                match expected {
                    Ok(version) => {
                        let metadata = result.unwrap();
                        assert_eq!(
                            (metadata.version, metadata.expires_at),
                            (*version, Some(120))
                        );
                        let entry = store.get("key").unwrap().unwrap();
                        assert_eq!(entry.value, [7]);
                        assert_eq!((entry.version, entry.expires_at), (*version, Some(120)));
                        assert_eq!(store.len(), 1);
                    }
                    Err(error) => {
                        assert_eq!(&result.unwrap_err(), error);
                        match initial_ttl {
                            Some(40) => {
                                let original = store.get("key").unwrap().unwrap();
                                assert_eq!(original.value, [6]);
                                assert_eq!((original.version, original.expires_at), (2, Some(130)));
                                assert_eq!(store.len(), 1);
                            }
                            _ => {
                                assert!(store.get("key").unwrap().is_none());
                                assert!(store.is_empty());
                                assert_eq!(
                                    store.cleanup_expired(),
                                    usize::from(initial_ttl.is_some())
                                );
                            }
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn delete_only_a_live_matching_version() {
        let mut store = KvStore::with_time(10);
        assert_eq!(store.delete_if_version("key", 1), Err(mismatch(1, None)));
        store.put("key", vec![1]).unwrap();
        store.put("key", vec![2]).unwrap();
        assert_eq!(store.delete_if_version("key", 1), Err(mismatch(1, Some(2))));
        let entry = store.get("key").unwrap().unwrap();
        assert_eq!((entry.version, entry.value), (2, vec![2]));
        assert!(store.delete_if_version("key", 2).unwrap());
        assert_eq!(store.delete_if_version("key", 2), Err(mismatch(2, None)));

        store
            .put_with_options(
                "key",
                vec![3],
                WriteOptions {
                    ttl_ms: Some(2),
                    ..WriteOptions::default()
                },
            )
            .unwrap();
        store.advance_time(2);
        assert_eq!(store.delete_if_version("key", 1), Err(mismatch(1, None)));
        assert!(!store.delete("key").unwrap());
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    fn options(ttl_ms: u64) -> WriteOptions {
        WriteOptions {
            ttl_ms: Some(ttl_ms),
            ..WriteOptions::default()
        }
    }

    #[test]
    fn expire_on_the_boundary_and_reset_the_version() {
        let mut store = KvStore::with_time(100);
        store.put("rolling", vec![1]).unwrap();
        let metadata = store
            .put_with_options("rolling", vec![2], options(10))
            .unwrap();
        assert_eq!((metadata.version, metadata.expires_at), (2, Some(110)));
        let zero = store.put_with_options("zero", vec![0], options(0)).unwrap();
        assert_eq!((zero.version, zero.expires_at), (1, Some(100)));
        assert!(store.get("zero").unwrap().is_none());
        assert_eq!(store.len(), 1);

        let shared = &store;
        assert_eq!(shared.now(), 100);
        shared.advance_time(9);
        assert_eq!(shared.now(), 109);
        assert_eq!(
            shared.get("rolling").unwrap().unwrap().expires_at,
            Some(110)
        );
        shared.advance_time(1);
        assert_eq!(shared.now(), 110);
        assert!(shared.get("rolling").unwrap().is_none());
        assert!(shared.is_empty());

        let recreated = store.put("rolling", vec![3]).unwrap();
        assert_eq!((recreated.version, recreated.expires_at), (1, None));
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.cleanup_expired(), 0);
        assert_eq!(store.get("rolling").unwrap().unwrap().value, [3]);

        store
            .put_with_options("rolling", vec![4], options(1))
            .unwrap();
        assert_eq!(store.put("rolling", vec![5]).unwrap().expires_at, None);
        store.set_time(u64::MAX);
        assert_eq!(store.get("rolling").unwrap().unwrap().value, [5]);
    }

    #[test]
    fn saturate_timestamps_and_clock_advancement() {
        let mut store = KvStore::with_time(0);
        store.set_time(u64::MAX - 1);
        let metadata = store.put_with_options("key", vec![1], options(5)).unwrap();
        assert_eq!(metadata.expires_at, Some(u64::MAX));
        assert!(store.get("key").unwrap().is_some());
        store.advance_time(5);
        assert_eq!(store.now(), u64::MAX);
        assert!(store.get("key").unwrap().is_none());
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.cleanup_expired(), 0);
    }

    #[test]
    fn clean_only_the_current_scope_and_keep_expired_writes_shadowing() {
        let mut store = KvStore::with_time(0);
        store.put("shadowed", vec![1]).unwrap();
        store.put("committed", vec![2]).unwrap();
        store.put_with_options("base", vec![3], options(1)).unwrap();
        store
            .put_with_options("future", vec![4], options(10))
            .unwrap();
        store.begin();
        store
            .put_with_options("outer", vec![5], options(1))
            .unwrap();
        store.begin();
        store
            .put_with_options("shadowed", vec![6], options(1))
            .unwrap();
        store
            .put_with_options("committed", vec![7], options(1))
            .unwrap();
        store
            .put_with_options("inner", vec![8], options(1))
            .unwrap();

        store.set_time(1);
        assert!(store.get("shadowed").unwrap().is_none());
        assert_eq!(store.cleanup_expired(), 3);
        assert_eq!(store.cleanup_expired(), 0);
        assert!(store.get("shadowed").unwrap().is_none());
        assert_eq!(store.len(), 1);
        assert_eq!(store.scan_prefix("", None)[0].key, "future");
        store.rollback().unwrap();
        assert_eq!(store.get("shadowed").unwrap().unwrap().value, [1]);

        store.begin();
        store
            .put_with_options("committed", vec![9], options(0))
            .unwrap();
        assert_eq!(store.cleanup_expired(), 1);
        store.commit().unwrap();
        assert!(store.get("committed").unwrap().is_none());
        assert_eq!(store.cleanup_expired(), 1);
        store.commit().unwrap();
        assert!(store.get("committed").unwrap().is_none());
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.cleanup_expired(), 0);
        assert_eq!(store.len(), 2);
        assert_eq!(store.get("future").unwrap().unwrap().expires_at, Some(10));
    }
}

mod scans {
    use super::*;

    #[test]
    fn order_and_limit_live_keys_across_transaction_layers() {
        let mut store = KvStore::with_time(0);
        for key in ["p/β", "p/2", "other", "p/10", "p", "p/α"] {
            store.put(key, vec![1]).unwrap();
        }
        store
            .put_with_options(
                "p/0",
                vec![9],
                WriteOptions {
                    ttl_ms: Some(1),
                    ..WriteOptions::default()
                },
            )
            .unwrap();
        store.set_time(1);
        store.begin();
        store.delete("p/2").unwrap();
        store.put("p/10", vec![2]).unwrap();
        store.begin();
        store.put("p/1", vec![3]).unwrap();
        store.put("p/10", vec![4]).unwrap();

        let view = &store;
        for (prefix, limit, expected) in [
            ("", None, &["other", "p", "p/1", "p/10", "p/α", "p/β"][..]),
            ("p", None, &["p", "p/1", "p/10", "p/α", "p/β"]),
            ("p/", Some(0), &[]),
            ("p/", Some(2), &["p/1", "p/10"]),
            ("p/α", Some(10), &["p/α"]),
            ("missing", None, &[]),
        ] {
            let entries = view.scan_prefix(prefix, limit);
            let keys: Vec<_> = entries.iter().map(|entry| entry.key.as_str()).collect();
            assert_eq!(keys, expected);
        }
        let entry = view.scan_prefix("p/10", None).pop().unwrap();
        assert_eq!(
            (entry.value, entry.version, entry.expires_at),
            (vec![4], 3, None)
        );
        assert_eq!(view.len(), 6);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_a_single_transaction() {
        let mut store = KvStore::with_time(0);
        assert_eq!(store.transaction_depth(), 0);
        assert!(matches!(
            store.commit(),
            Err(StoreError::NoActiveTransaction)
        ));
        assert!(matches!(
            store.rollback(),
            Err(StoreError::NoActiveTransaction)
        ));
        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        store.put("key", vec![1]).unwrap();
        assert_eq!(store.get("key").unwrap().unwrap().value, [1]);
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 0);

        store.begin();
        assert!(store.delete_if_version("key", 1).unwrap());
        assert!(store.get("key").unwrap().is_none());
        assert!(store.is_empty());
        let recreated = store.put("key", vec![2]).unwrap();
        assert_eq!(recreated.version, 1);
        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().value, [1]);
    }

    #[test]
    fn roll_back_inner_commits_and_commit_after_inner_rollback() {
        let mut store = KvStore::with_time(0);
        store.put("base", vec![0]).unwrap();

        store.begin();
        store.put("outer", vec![1]).unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        store.delete("base").unwrap();
        store.put("inner", vec![2]).unwrap();
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert!(store.get("base").unwrap().is_none());
        assert_eq!(store.len(), 2);
        assert_eq!(store.get("inner").unwrap().unwrap().value, [2]);
        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert!(store.get("inner").unwrap().is_none());
        assert!(store.get("outer").unwrap().is_none());
        assert_eq!(store.get("base").unwrap().unwrap().value, [0]);

        store.begin();
        store.put("outer", vec![1]).unwrap();
        store.begin();
        store.delete("base").unwrap();
        store.put("inner", vec![2]).unwrap();
        store.rollback().unwrap();
        assert_eq!(store.get("base").unwrap().unwrap().value, [0]);
        assert!(store.get("inner").unwrap().is_none());
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("outer").unwrap().unwrap().value, [1]);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn commit_every_level_and_preserve_the_latest_visible_state() {
        let mut store = KvStore::with_time(0);
        store.put("key", vec![0]).unwrap();
        store.put("deleted", vec![0]).unwrap();
        store.begin();
        store.put("key", vec![1]).unwrap();
        store.begin();
        store.put("key", vec![2]).unwrap();
        store.delete("deleted").unwrap();
        store.begin();
        let view = &store;
        assert_eq!(view.transaction_depth(), 3);
        assert!(view.get("deleted").unwrap().is_none());
        let last = store
            .put_with_options(
                "key",
                vec![3],
                WriteOptions {
                    only_if_present: true,
                    expected_version: Some(3),
                    ..WriteOptions::default()
                },
            )
            .unwrap();
        assert_eq!(last.version, 4);

        for expected_depth in (0..3).rev() {
            store.commit().unwrap();
            assert_eq!(store.transaction_depth(), expected_depth);
            let entry = store.get("key").unwrap().unwrap();
            assert_eq!((entry.value, entry.version), (vec![3], 4));
            assert_eq!(store.len(), 1);
            assert!(store.get("deleted").unwrap().is_none());
        }
    }

    #[test]
    fn handle_depth_beyond_the_three_level_scenarios() {
        let mut store = KvStore::with_time(0);
        let depth = 128;
        for level in 1..=depth {
            store.begin();
            assert_eq!(store.transaction_depth(), level);
            assert_eq!(
                store
                    .put("key", level.to_le_bytes().to_vec())
                    .unwrap()
                    .version,
                level as u64,
            );
        }
        for level in (1..=depth).rev() {
            assert_eq!(
                store.get("key").unwrap().unwrap().value,
                level.to_le_bytes()
            );
            store.rollback().unwrap();
        }
        assert_eq!(store.transaction_depth(), 0);
        assert!(store.is_empty());
    }
}

mod diagnostics {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn read_system_time_in_unix_milliseconds() {
        let system_now = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        };
        let before = system_now();
        let observed = u128::from(KvStore::new().now());
        let after = system_now();
        assert!((before..=after).contains(&observed));
    }

    #[test]
    fn format_errors_with_their_context() {
        let cases: [(StoreError, &[&str]); 6] = [
            (StoreError::EmptyKey, &["empty", "key"]),
            (StoreError::NoActiveTransaction, &["transaction"]),
            (
                StoreError::KeyAlreadyExists {
                    key: "widget".into(),
                },
                &["widget", "exist"],
            ),
            (
                StoreError::KeyNotFound {
                    key: "widget".into(),
                },
                &["widget", "not found"],
            ),
            (
                StoreError::VersionMismatch {
                    key: "widget".into(),
                    expected: 123,
                    actual: Some(456),
                },
                &["widget", "version", "123", "456"],
            ),
            (
                StoreError::VersionMismatch {
                    key: "widget".into(),
                    expected: 123,
                    actual: None,
                },
                &["widget", "version", "123"],
            ),
        ];

        for (error, parts) in cases {
            let error: &dyn std::error::Error = &error;
            let message = error.to_string().to_lowercase();
            for part in parts {
                assert!(
                    message.contains(part),
                    "{message:?} should contain {part:?}"
                );
            }
        }
    }
}
