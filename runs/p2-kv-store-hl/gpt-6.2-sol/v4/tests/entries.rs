use p2_kv_store::{Entry, KvStore, StoreError, WriteMetadata, WriteOptions};

mod basic {
    use super::*;

    #[test]
    fn stores_bytes_and_tracks_each_keys_version() {
        let mut store = KvStore::with_manual_time(50);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("missing"), Ok(None));
        assert_eq!(store.delete("missing"), Ok(false));

        let bytes = vec![0, 255, 128, b'a'];
        assert_eq!(
            store.put("caf\u{e9}", bytes.clone()),
            Ok(WriteMetadata {
                version: 1,
                expires_at: None,
            })
        );
        assert_eq!(
            store.get("caf\u{e9}"),
            Ok(Some(Entry {
                key: "caf\u{e9}".into(),
                value: bytes,
                version: 1,
                expires_at: None,
            }))
        );

        assert_eq!(store.put("other", vec![]).unwrap().version, 1);
        assert_eq!(store.put("caf\u{e9}", vec![1]).unwrap().version, 2);
        assert_eq!(store.get("caf\u{e9}").unwrap().unwrap().value, vec![1]);
        assert_eq!(store.get("other").unwrap().unwrap().value, Vec::<u8>::new());
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        assert_eq!(store.delete("caf\u{e9}"), Ok(true));
        assert_eq!(store.delete("caf\u{e9}"), Ok(false));
        assert_eq!(store.get("caf\u{e9}"), Ok(None));
        assert_eq!(store.len(), 1);
        assert_eq!(store.put("caf\u{e9}", vec![2]).unwrap().version, 1);
        assert_eq!(store.delete("caf\u{e9}"), Ok(true));
        assert_eq!(store.delete("other"), Ok(true));
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_empty_keys_before_any_precondition() {
        let mut store = KvStore::with_manual_time(0);
        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(store.put("", vec![1]), Err(StoreError::EmptyKey));
        assert_eq!(
            store.put_with_options(
                "",
                vec![1],
                WriteOptions {
                    ttl_ms: Some(1),
                    only_if_absent: true,
                    only_if_present: true,
                    expected_version: Some(1),
                },
            ),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn checks_existence_before_version_and_preserves_live_entries_on_failure() {
        let mut store = KvStore::with_manual_time(100);
        store.put("key", vec![1]).unwrap();
        let original = store.get("key").unwrap();

        assert_eq!(
            store.put_with_options(
                "key",
                vec![2],
                WriteOptions {
                    ttl_ms: Some(0),
                    only_if_absent: true,
                    only_if_present: true,
                    expected_version: Some(9),
                },
            ),
            Err(StoreError::KeyAlreadyExists { key: "key".into() })
        );
        assert_eq!(store.get("key").unwrap(), original);

        assert_eq!(
            store.put_with_options(
                "key",
                vec![3],
                WriteOptions {
                    ttl_ms: Some(0),
                    only_if_present: true,
                    expected_version: Some(9),
                    ..WriteOptions::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "key".into(),
                expected: 9,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("key").unwrap(), original);

        assert_eq!(
            store.put_with_options(
                "key",
                vec![4],
                WriteOptions {
                    ttl_ms: Some(20),
                    only_if_present: true,
                    expected_version: Some(1),
                    ..WriteOptions::default()
                },
            ),
            Ok(WriteMetadata {
                version: 2,
                expires_at: Some(120),
            })
        );
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![4]);

        let metadata = store
            .put_with_options(
                "key",
                vec![5],
                WriteOptions {
                    only_if_present: true,
                    ..WriteOptions::default()
                },
            )
            .unwrap();
        assert_eq!(metadata.version, 3);
        assert_eq!(metadata.expires_at, None);
        store.set_time(120);
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![5]);
    }

    #[test]
    fn checks_missing_and_expired_keys_with_the_same_precedence() {
        for expired in [false, true] {
            let mut store = KvStore::with_manual_time(100);
            if expired {
                store
                    .put_with_options(
                        "key",
                        vec![1],
                        WriteOptions {
                            ttl_ms: Some(1),
                            ..WriteOptions::default()
                        },
                    )
                    .unwrap();
                store.set_time(101);
            }

            assert_eq!(
                store.put_with_options(
                    "key",
                    vec![2],
                    WriteOptions {
                        only_if_absent: true,
                        only_if_present: true,
                        expected_version: Some(1),
                        ..WriteOptions::default()
                    },
                ),
                Err(StoreError::KeyNotFound { key: "key".into() })
            );
            assert_eq!(
                store.put_with_options(
                    "key",
                    vec![3],
                    WriteOptions {
                        only_if_absent: true,
                        expected_version: Some(1),
                        ..WriteOptions::default()
                    },
                ),
                Err(StoreError::VersionMismatch {
                    key: "key".into(),
                    expected: 1,
                    actual: None,
                })
            );
            assert_eq!(store.get("key"), Ok(None));
            assert_eq!(store.len(), 0);

            assert_eq!(
                store.put_with_options(
                    "key",
                    vec![4],
                    WriteOptions {
                        ttl_ms: Some(30),
                        only_if_absent: true,
                        ..WriteOptions::default()
                    },
                ),
                Ok(WriteMetadata {
                    version: 1,
                    expires_at: Some(store.now_ms() + 30),
                })
            );
            assert_eq!(store.get("key").unwrap().unwrap().value, vec![4]);
        }
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn removes_only_a_live_entry_with_the_expected_version() {
        let mut store = KvStore::with_manual_time(0);
        store.put("key", vec![1]).unwrap();
        store.put("key", vec![2]).unwrap();
        let original = store.get("key").unwrap();

        assert_eq!(
            store.delete_if_version("key", 1),
            Err(StoreError::VersionMismatch {
                key: "key".into(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert_eq!(store.get("key").unwrap(), original);
        assert_eq!(store.delete_if_version("key", 2), Ok(true));
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(
            store.delete_if_version("key", 2),
            Err(StoreError::VersionMismatch {
                key: "key".into(),
                expected: 2,
                actual: None,
            })
        );
    }

    #[test]
    fn treats_expired_keys_as_missing() {
        let mut store = KvStore::with_manual_time(10);
        store
            .put_with_options(
                "key",
                vec![1],
                WriteOptions {
                    ttl_ms: Some(5),
                    ..WriteOptions::default()
                },
            )
            .unwrap();
        store.set_time(15);

        assert_eq!(
            store.delete_if_version("key", 1),
            Err(StoreError::VersionMismatch {
                key: "key".into(),
                expected: 1,
                actual: None,
            })
        );
        assert_eq!(store.delete("key"), Ok(false));
        assert!(store.is_empty());
    }
}

mod errors {
    use super::*;

    #[test]
    fn formats_structured_errors_for_people() {
        let examples = [
            (StoreError::EmptyKey, vec!["empty", "key"]),
            (StoreError::NoActiveTransaction, vec!["transaction"]),
            (
                StoreError::KeyAlreadyExists {
                    key: "alpha".into(),
                },
                vec!["alpha", "exist"],
            ),
            (
                StoreError::KeyNotFound { key: "beta".into() },
                vec!["beta", "found"],
            ),
            (
                StoreError::VersionMismatch {
                    key: "gamma".into(),
                    expected: 71,
                    actual: Some(42),
                },
                vec!["gamma", "version", "71", "42"],
            ),
            (
                StoreError::VersionMismatch {
                    key: "delta".into(),
                    expected: 71,
                    actual: None,
                },
                vec!["delta", "version", "71"],
            ),
        ];

        for (error, fragments) in examples {
            let error: &dyn std::error::Error = &error;
            let message = error.to_string().to_ascii_lowercase();
            for fragment in fragments {
                assert!(
                    message.contains(fragment),
                    "missing {fragment:?} in {message:?}"
                );
            }
        }
    }
}
