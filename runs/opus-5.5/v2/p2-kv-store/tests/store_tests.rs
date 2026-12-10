use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

fn store_at(now_ms: u64) -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(now_ms))
}

fn keys_of(entries: &[Entry]) -> Vec<&str> {
    entries.iter().map(|entry| entry.key.as_str()).collect()
}

mod basic {
    use super::*;

    #[test]
    fn new_store_is_empty() {
        let store = store_at(0);

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("missing"), Ok(None));
    }

    #[test]
    fn set_returns_meta_and_get_returns_entry() {
        let mut store = store_at(100);

        let meta = store
            .set("alpha", b"one".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None
            }
        );
        assert_eq!(
            store.get("alpha"),
            Ok(Some(Entry {
                key: "alpha".to_string(),
                value: b"one".to_vec(),
                meta: EntryMeta {
                    version: 1,
                    expires_at_ms: None
                },
            }))
        );
    }

    #[test]
    fn set_accepts_owned_string_key() {
        let mut store = store_at(0);

        store
            .set(String::from("owned"), vec![1, 2, 3], SetOptions::default())
            .unwrap();

        assert_eq!(store.get("owned").unwrap().unwrap().value, vec![1, 2, 3]);
    }

    #[test]
    fn overwrite_increments_version_and_replaces_value() {
        let mut store = store_at(0);

        let first = store
            .set("k", b"v1".to_vec(), SetOptions::default())
            .unwrap();
        let second = store
            .set("k", b"v2".to_vec(), SetOptions::default())
            .unwrap();
        let third = store
            .set("k", b"v3".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(first.version, 1);
        assert_eq!(second.version, 2);
        assert_eq!(third.version, 3);

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"v3".to_vec());
        assert_eq!(entry.meta.version, 3);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn delete_removes_live_key_and_reports_absent_key() {
        let mut store = store_at(0);
        store
            .set("k", b"v".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(store.delete("k"), Ok(true));
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.delete("k"), Ok(false));
        assert_eq!(store.delete("never"), Ok(false));
        assert!(store.is_empty());
    }

    #[test]
    fn recreating_deleted_key_resets_version_to_one() {
        let mut store = store_at(0);
        store
            .set("k", b"a".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("k", b"b".to_vec(), SetOptions::default())
            .unwrap();

        store.delete("k").unwrap();
        let meta = store
            .set("k", b"c".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn len_and_is_empty_track_live_keys() {
        let mut store = store_at(0);

        store.set("a", vec![], SetOptions::default()).unwrap();
        store.set("b", vec![], SetOptions::default()).unwrap();
        store.set("a", vec![1], SetOptions::default()).unwrap();

        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        store.delete("a").unwrap();
        store.delete("b").unwrap();

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn empty_key_is_rejected_everywhere() {
        let mut store = store_at(0);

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
        let mut store = store_at(0);
        let options = SetOptions {
            only_if_present: true,
            expected_version: Some(7),
            ..Default::default()
        };

        assert_eq!(
            store.set("", b"v".to_vec(), options),
            Err(StoreError::EmptyKey)
        );
    }

    #[test]
    fn clock_accessor_exposes_injected_clock() {
        let store = store_at(42);

        assert_eq!(store.clock().now_ms(), 42);

        store.clock().advance(8);

        assert_eq!(store.clock().now_ms(), 50);
    }
}

mod ttl {
    use super::*;

    #[test]
    fn ttl_sets_expires_at_from_clock() {
        let mut store = store_at(1_000);

        let meta = store
            .set(
                "k",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(500),
                    ..Default::default()
                },
            )
            .unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: Some(1_500)
            }
        );
        assert_eq!(
            store.get("k").unwrap().unwrap().meta.expires_at_ms,
            Some(1_500)
        );
    }

    #[test]
    fn no_ttl_never_expires() {
        let mut store = store_at(0);
        store
            .set("k", b"v".to_vec(), SetOptions::default())
            .unwrap();

        store.clock().set(u64::MAX);

        assert!(store.get("k").unwrap().is_some());
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn ttl_expiry_saturates_at_u64_max() {
        let mut store = store_at(u64::MAX - 10);

        let meta = store
            .set(
                "k",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..Default::default()
                },
            )
            .unwrap();

        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
    }

    #[test]
    fn entry_visible_before_expiry() {
        let mut store = store_at(1_000);
        store
            .set(
                "k",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..Default::default()
                },
            )
            .unwrap();

        store.clock().advance(99);

        assert_eq!(store.get("k").unwrap().unwrap().value, b"v".to_vec());
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
    }

    #[test]
    fn entry_expires_exactly_at_boundary() {
        let mut store = store_at(1_000);
        store
            .set(
                "k",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..Default::default()
                },
            )
            .unwrap();

        store.clock().set(1_100);

        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(store.scan_prefix("", None).is_empty());
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = store_at(5_000);

        let meta = store
            .set(
                "k",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(0),
                    ..Default::default()
                },
            )
            .unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: Some(5_000)
            }
        );
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn delete_of_expired_key_returns_false() {
        let mut store = store_at(0);
        store
            .set(
                "k",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();

        store.clock().advance(10);

        assert_eq!(store.delete("k"), Ok(false));
    }

    #[test]
    fn recreating_expired_key_resets_version_to_one() {
        let mut store = store_at(0);
        store
            .set(
                "k",
                b"a".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "k",
                b"b".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();

        store.clock().advance(10);
        let meta = store
            .set("k", b"c".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None
            }
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"c".to_vec());
    }

    #[test]
    fn overwrite_without_ttl_clears_expiry() {
        let mut store = store_at(0);
        store
            .set(
                "k",
                b"a".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();

        let meta = store
            .set("k", b"b".to_vec(), SetOptions::default())
            .unwrap();
        store.clock().advance(1_000);

        assert_eq!(
            meta,
            EntryMeta {
                version: 2,
                expires_at_ms: None
            }
        );
        assert!(store.get("k").unwrap().is_some());
    }

    #[test]
    fn purge_expired_removes_only_expired_entries() {
        let mut store = store_at(0);
        store
            .set(
                "short1",
                vec![],
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "short2",
                vec![],
                SetOptions {
                    ttl_ms: Some(20),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "long",
                vec![],
                SetOptions {
                    ttl_ms: Some(100),
                    ..Default::default()
                },
            )
            .unwrap();
        store.set("forever", vec![], SetOptions::default()).unwrap();

        store.clock().set(20);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.len(), 2);
        assert_eq!(
            keys_of(&store.scan_prefix("", None)),
            vec!["forever", "long"]
        );
        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn purge_expired_in_transaction_only_touches_innermost_layer() {
        let mut store = store_at(0);
        store
            .set(
                "base",
                vec![],
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store.begin();
        store
            .set(
                "tx1",
                vec![],
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "tx2",
                vec![],
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store.set("tx_live", vec![], SetOptions::default()).unwrap();

        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.len(), 1);

        store.rollback().unwrap();

        assert_eq!(store.purge_expired(), 1);
        assert!(store.is_empty());
    }
}

mod conditional_set {
    use super::*;

    fn store_with_live_and_expired() -> KvStore<ManualClock> {
        let mut store = store_at(0);
        store
            .set("live", b"l1".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("live", b"l2".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set(
                "expired",
                b"e1".to_vec(),
                SetOptions {
                    ttl_ms: Some(5),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "expired",
                b"e2".to_vec(),
                SetOptions {
                    ttl_ms: Some(5),
                    ..Default::default()
                },
            )
            .unwrap();
        store.clock().advance(5);

        store
    }

    mod only_if_absent {
        use super::*;

        #[test]
        fn succeeds_on_absent_key() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_absent: true,
                ..Default::default()
            };

            let meta = store.set("absent", b"v".to_vec(), options).unwrap();

            assert_eq!(meta.version, 1);
            assert_eq!(store.get("absent").unwrap().unwrap().value, b"v".to_vec());
        }

        #[test]
        fn fails_on_live_key_without_mutation() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_absent: true,
                ..Default::default()
            };

            let result = store.set("live", b"new".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyAlreadyExists {
                    key: "live".to_string()
                })
            );
            let entry = store.get("live").unwrap().unwrap();
            assert_eq!(entry.value, b"l2".to_vec());
            assert_eq!(entry.meta.version, 2);
        }

        #[test]
        fn succeeds_on_expired_key_with_version_one() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_absent: true,
                ..Default::default()
            };

            let meta = store.set("expired", b"new".to_vec(), options).unwrap();

            assert_eq!(
                meta,
                EntryMeta {
                    version: 1,
                    expires_at_ms: None
                }
            );
        }
    }

    mod only_if_present {
        use super::*;

        #[test]
        fn fails_on_absent_key_without_mutation() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_present: true,
                ..Default::default()
            };

            let result = store.set("absent", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyNotFound {
                    key: "absent".to_string()
                })
            );
            assert_eq!(store.get("absent"), Ok(None));
            assert_eq!(store.len(), 1);
        }

        #[test]
        fn succeeds_on_live_key() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_present: true,
                ..Default::default()
            };

            let meta = store.set("live", b"l3".to_vec(), options).unwrap();

            assert_eq!(meta.version, 3);
            assert_eq!(store.get("live").unwrap().unwrap().value, b"l3".to_vec());
        }

        #[test]
        fn fails_on_expired_key() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_present: true,
                ..Default::default()
            };

            let result = store.set("expired", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyNotFound {
                    key: "expired".to_string()
                })
            );
            assert_eq!(store.get("expired"), Ok(None));
        }
    }

    mod expected_version {
        use super::*;

        #[test]
        fn succeeds_when_version_matches() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                expected_version: Some(2),
                ..Default::default()
            };

            let meta = store.set("live", b"l3".to_vec(), options).unwrap();

            assert_eq!(meta.version, 3);
        }

        #[test]
        fn fails_on_mismatch_without_mutation() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                expected_version: Some(1),
                ..Default::default()
            };

            let result = store.set("live", b"new".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::VersionMismatch {
                    key: "live".to_string(),
                    expected: 1,
                    actual: Some(2),
                })
            );
            let entry = store.get("live").unwrap().unwrap();
            assert_eq!(entry.value, b"l2".to_vec());
            assert_eq!(entry.meta.version, 2);
        }

        #[test]
        fn fails_on_absent_key_with_actual_none() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                expected_version: Some(1),
                ..Default::default()
            };

            let result = store.set("absent", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::VersionMismatch {
                    key: "absent".to_string(),
                    expected: 1,
                    actual: None,
                })
            );
            assert_eq!(store.get("absent"), Ok(None));
        }

        #[test]
        fn fails_on_expired_key_with_actual_none() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                expected_version: Some(2),
                ..Default::default()
            };

            let result = store.set("expired", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::VersionMismatch {
                    key: "expired".to_string(),
                    expected: 2,
                    actual: None,
                })
            );
            assert_eq!(store.get("expired"), Ok(None));
        }
    }

    mod combined {
        use super::*;

        #[test]
        fn absent_and_present_on_live_key_reports_already_exists() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..Default::default()
            };

            let result = store.set("live", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyAlreadyExists {
                    key: "live".to_string()
                })
            );
        }

        #[test]
        fn absent_and_present_on_absent_key_reports_not_found() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..Default::default()
            };

            let result = store.set("absent", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyNotFound {
                    key: "absent".to_string()
                })
            );
        }

        #[test]
        fn absent_and_present_on_expired_key_reports_not_found() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..Default::default()
            };

            let result = store.set("expired", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyNotFound {
                    key: "expired".to_string()
                })
            );
        }

        #[test]
        fn only_if_absent_checked_before_expected_version() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_absent: true,
                expected_version: Some(99),
                ..Default::default()
            };

            let result = store.set("live", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyAlreadyExists {
                    key: "live".to_string()
                })
            );
        }

        #[test]
        fn only_if_present_checked_before_expected_version() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_present: true,
                expected_version: Some(1),
                ..Default::default()
            };

            let result = store.set("absent", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyNotFound {
                    key: "absent".to_string()
                })
            );
        }

        #[test]
        fn only_if_absent_with_expected_version_on_absent_key_reports_mismatch() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_absent: true,
                expected_version: Some(1),
                ..Default::default()
            };

            let result = store.set("absent", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::VersionMismatch {
                    key: "absent".to_string(),
                    expected: 1,
                    actual: None,
                })
            );
            assert_eq!(store.get("absent"), Ok(None));
        }

        #[test]
        fn only_if_present_with_expected_version_mismatch() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                only_if_present: true,
                expected_version: Some(5),
                ..Default::default()
            };

            let result = store.set("live", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::VersionMismatch {
                    key: "live".to_string(),
                    expected: 5,
                    actual: Some(2),
                })
            );
        }

        #[test]
        fn only_if_present_with_matching_version_and_ttl_succeeds() {
            let mut store = store_with_live_and_expired();
            let options = SetOptions {
                ttl_ms: Some(50),
                expected_version: Some(2),
                only_if_present: true,
                only_if_absent: false,
            };

            let meta = store.set("live", b"l3".to_vec(), options).unwrap();

            assert_eq!(
                meta,
                EntryMeta {
                    version: 3,
                    expires_at_ms: Some(55)
                }
            );
        }

        #[test]
        fn failed_set_does_not_change_len_or_scan() {
            let mut store = store_with_live_and_expired();
            let before = store.scan_prefix("", None);

            let _ = store.set(
                "live",
                b"x".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    ..Default::default()
                },
            );
            let _ = store.set(
                "absent",
                b"x".to_vec(),
                SetOptions {
                    only_if_present: true,
                    ..Default::default()
                },
            );
            let _ = store.set(
                "live",
                b"x".to_vec(),
                SetOptions {
                    expected_version: Some(9),
                    ..Default::default()
                },
            );

            assert_eq!(store.scan_prefix("", None), before);
            assert_eq!(store.len(), 1);
        }
    }
}

mod delete_if_version {
    use super::*;

    #[test]
    fn deletes_on_matching_version() {
        let mut store = store_at(0);
        store
            .set("k", b"a".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("k", b"b".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert_eq!(store.get("k"), Ok(None));
        assert!(store.is_empty());
    }

    #[test]
    fn mismatched_version_errors_without_deleting() {
        let mut store = store_at(0);
        store
            .set("k", b"a".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("k", b"b".to_vec(), SetOptions::default())
            .unwrap();

        let result = store.delete_if_version("k", 1);

        assert_eq!(
            result,
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().meta.version, 2);
    }

    #[test]
    fn absent_key_errors_with_actual_none() {
        let mut store = store_at(0);

        let result = store.delete_if_version("absent", 3);

        assert_eq!(
            result,
            Err(StoreError::VersionMismatch {
                key: "absent".to_string(),
                expected: 3,
                actual: None,
            })
        );
    }

    #[test]
    fn expired_key_errors_with_actual_none() {
        let mut store = store_at(0);
        store
            .set(
                "k",
                b"a".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();

        store.clock().advance(10);
        let result = store.delete_if_version("k", 1);

        assert_eq!(
            result,
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None,
            })
        );
    }

    #[test]
    fn works_against_transactional_version() {
        let mut store = store_at(0);
        store
            .set("k", b"a".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("k", b"b".to_vec(), SetOptions::default())
            .unwrap();

        let stale = store.delete_if_version("k", 1);

        assert_eq!(
            stale,
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert_eq!(store.get("k"), Ok(None));

        store.rollback().unwrap();

        assert_eq!(store.get("k").unwrap().unwrap().meta.version, 1);
    }
}

mod scan_prefix {
    use super::*;

    fn populated_store() -> KvStore<ManualClock> {
        let mut store = store_at(0);
        for key in ["user:2", "order:1", "user:10", "user:1", "admin", "user:3"] {
            store
                .set(key, key.as_bytes().to_vec(), SetOptions::default())
                .unwrap();
        }

        store
    }

    #[test]
    fn empty_prefix_returns_all_live_keys_in_order() {
        let store = populated_store();

        let entries = store.scan_prefix("", None);

        assert_eq!(
            keys_of(&entries),
            vec!["admin", "order:1", "user:1", "user:10", "user:2", "user:3"]
        );
    }

    #[test]
    fn specific_prefix_filters_and_orders_lexicographically() {
        let store = populated_store();

        let entries = store.scan_prefix("user:", None);

        assert_eq!(
            keys_of(&entries),
            vec!["user:1", "user:10", "user:2", "user:3"]
        );
        assert_eq!(entries[1].value, b"user:10".to_vec());
        assert_eq!(
            entries[1].meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None
            }
        );
    }

    #[test]
    fn prefix_without_matches_returns_empty() {
        let store = populated_store();

        assert!(store.scan_prefix("zzz", None).is_empty());
    }

    #[test]
    fn prefix_equal_to_full_key_matches_that_key() {
        let store = populated_store();

        assert_eq!(
            keys_of(&store.scan_prefix("user:1", None)),
            vec!["user:1", "user:10"]
        );
    }

    #[test]
    fn limit_zero_returns_empty() {
        let store = populated_store();

        assert!(store.scan_prefix("", Some(0)).is_empty());
    }

    #[test]
    fn limit_n_returns_first_n_in_order() {
        let store = populated_store();

        assert_eq!(
            keys_of(&store.scan_prefix("user:", Some(2))),
            vec!["user:1", "user:10"]
        );
        assert_eq!(store.scan_prefix("user:", Some(100)).len(), 4);
    }

    #[test]
    fn excludes_expired_keys_and_limit_counts_only_live() {
        let mut store = store_at(0);
        store
            .set(
                "p:a",
                vec![],
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store.set("p:b", vec![], SetOptions::default()).unwrap();
        store
            .set(
                "p:c",
                vec![],
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store.set("p:d", vec![], SetOptions::default()).unwrap();

        store.clock().advance(10);

        assert_eq!(keys_of(&store.scan_prefix("p:", None)), vec!["p:b", "p:d"]);
        assert_eq!(keys_of(&store.scan_prefix("p:", Some(1))), vec!["p:b"]);
    }

    #[test]
    fn excludes_transactionally_deleted_keys() {
        let mut store = populated_store();
        store.begin();

        store.delete("user:1").unwrap();
        store.delete("user:2").unwrap();

        assert_eq!(
            keys_of(&store.scan_prefix("user:", None)),
            vec!["user:10", "user:3"]
        );
        assert_eq!(
            keys_of(&store.scan_prefix("user:", Some(1))),
            vec!["user:10"]
        );
    }

    #[test]
    fn includes_transactional_inserts_and_updates_without_duplicates() {
        let mut store = populated_store();
        store.begin();

        store
            .set("user:0", b"new".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("user:2", b"updated".to_vec(), SetOptions::default())
            .unwrap();

        let entries = store.scan_prefix("user:", None);

        assert_eq!(
            keys_of(&entries),
            vec!["user:0", "user:1", "user:10", "user:2", "user:3"]
        );
        assert_eq!(entries[0].value, b"new".to_vec());
        assert_eq!(entries[0].meta.version, 1);
        assert_eq!(entries[3].value, b"updated".to_vec());
        assert_eq!(entries[3].meta.version, 2);
    }

    #[test]
    fn merges_across_nested_layers() {
        let mut store = populated_store();
        store.begin();
        store.delete("user:1").unwrap();
        store
            .set("user:4", b"outer".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();

        store
            .set("user:1", b"revived".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("user:4").unwrap();
        store
            .set("user:3", b"inner".to_vec(), SetOptions::default())
            .unwrap();

        let entries = store.scan_prefix("user:", None);

        assert_eq!(
            keys_of(&entries),
            vec!["user:1", "user:10", "user:2", "user:3"]
        );
        assert_eq!(entries[0].value, b"revived".to_vec());
        assert_eq!(entries[0].meta.version, 1);
        assert_eq!(entries[3].value, b"inner".to_vec());
        assert_eq!(entries[3].meta.version, 2);
    }

    #[test]
    fn excludes_expired_transactional_writes() {
        let mut store = populated_store();
        store.begin();

        store
            .set(
                "user:9",
                vec![],
                SetOptions {
                    ttl_ms: Some(5),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "user:2",
                vec![],
                SetOptions {
                    ttl_ms: Some(5),
                    ..Default::default()
                },
            )
            .unwrap();
        store.clock().advance(5);

        assert_eq!(
            keys_of(&store.scan_prefix("user:", None)),
            vec!["user:1", "user:10", "user:3"]
        );
        assert_eq!(store.len(), 5);
    }
}

mod transactions {
    use super::*;

    mod errors {
        use super::*;

        #[test]
        fn commit_without_transaction_fails() {
            let mut store = store_at(0);

            assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
            assert_eq!(store.tx_depth(), 0);
        }

        #[test]
        fn rollback_without_transaction_fails() {
            let mut store = store_at(0);

            assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
            assert_eq!(store.tx_depth(), 0);
        }

        #[test]
        fn extra_commit_after_closing_all_layers_fails() {
            let mut store = store_at(0);
            store.begin();
            store.begin();

            assert_eq!(store.commit(), Ok(()));
            assert_eq!(store.rollback(), Ok(()));
            assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
            assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        }
    }

    mod depth {
        use super::*;

        #[test]
        fn begin_commit_and_rollback_track_depth() {
            let mut store = store_at(0);

            store.begin();
            assert_eq!(store.tx_depth(), 1);
            store.begin();
            assert_eq!(store.tx_depth(), 2);
            store.begin();
            assert_eq!(store.tx_depth(), 3);

            store.commit().unwrap();
            assert_eq!(store.tx_depth(), 2);
            store.rollback().unwrap();
            assert_eq!(store.tx_depth(), 1);
            store.commit().unwrap();
            assert_eq!(store.tx_depth(), 0);
        }
    }

    mod single_level {
        use super::*;

        #[test]
        fn read_your_writes() {
            let mut store = store_at(0);
            store.begin();

            let meta = store
                .set("k", b"v".to_vec(), SetOptions::default())
                .unwrap();

            assert_eq!(meta.version, 1);
            assert_eq!(store.get("k").unwrap().unwrap().value, b"v".to_vec());
            assert_eq!(store.len(), 1);
            assert!(!store.is_empty());
        }

        #[test]
        fn update_in_transaction_increments_base_version() {
            let mut store = store_at(0);
            store
                .set("k", b"v1".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();

            let meta = store
                .set("k", b"v2".to_vec(), SetOptions::default())
                .unwrap();

            assert_eq!(meta.version, 2);
            assert_eq!(store.get("k").unwrap().unwrap().value, b"v2".to_vec());
        }

        #[test]
        fn delete_shadows_base_entry() {
            let mut store = store_at(0);
            store
                .set("k", b"v".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();

            assert_eq!(store.delete("k"), Ok(true));
            assert_eq!(store.get("k"), Ok(None));
            assert_eq!(store.len(), 0);
            assert!(store.is_empty());
            assert_eq!(store.delete("k"), Ok(false));
        }

        #[test]
        fn set_after_tombstone_starts_at_version_one() {
            let mut store = store_at(0);
            store
                .set("k", b"a".to_vec(), SetOptions::default())
                .unwrap();
            store
                .set("k", b"b".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();

            store.delete("k").unwrap();
            let meta = store
                .set("k", b"c".to_vec(), SetOptions::default())
                .unwrap();

            assert_eq!(meta.version, 1);
        }

        #[test]
        fn conditional_set_sees_tombstone_as_absent() {
            let mut store = store_at(0);
            store
                .set("k", b"a".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store.delete("k").unwrap();

            let present = store.set(
                "k",
                b"b".to_vec(),
                SetOptions {
                    only_if_present: true,
                    ..Default::default()
                },
            );
            let absent = store.set(
                "k",
                b"b".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    ..Default::default()
                },
            );

            assert_eq!(
                present,
                Err(StoreError::KeyNotFound {
                    key: "k".to_string()
                })
            );
            assert_eq!(absent.unwrap().version, 1);
        }

        #[test]
        fn conditional_set_sees_transactional_write() {
            let mut store = store_at(0);
            store.begin();
            store
                .set("k", b"a".to_vec(), SetOptions::default())
                .unwrap();

            let result = store.set(
                "k",
                b"b".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    ..Default::default()
                },
            );

            assert_eq!(
                result,
                Err(StoreError::KeyAlreadyExists {
                    key: "k".to_string()
                })
            );
        }

        #[test]
        fn commit_applies_writes_and_deletes_to_base() {
            let mut store = store_at(0);
            store
                .set("keep", b"k".to_vec(), SetOptions::default())
                .unwrap();
            store
                .set("gone", b"g".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("new", b"n".to_vec(), SetOptions::default())
                .unwrap();
            store
                .set("keep", b"k2".to_vec(), SetOptions::default())
                .unwrap();
            store.delete("gone").unwrap();

            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["keep", "new"]);
            assert_eq!(store.get("keep").unwrap().unwrap().meta.version, 2);
            assert_eq!(store.get("gone"), Ok(None));
            assert_eq!(store.len(), 2);
        }

        #[test]
        fn rollback_discards_writes_and_deletes() {
            let mut store = store_at(0);
            store
                .set("keep", b"k".to_vec(), SetOptions::default())
                .unwrap();
            store
                .set("gone", b"g".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("new", b"n".to_vec(), SetOptions::default())
                .unwrap();
            store
                .set("keep", b"k2".to_vec(), SetOptions::default())
                .unwrap();
            store.delete("gone").unwrap();

            store.rollback().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["gone", "keep"]);
            let keep = store.get("keep").unwrap().unwrap();
            assert_eq!(keep.value, b"k".to_vec());
            assert_eq!(keep.meta.version, 1);
            assert_eq!(store.get("new"), Ok(None));
        }

        #[test]
        fn expired_base_key_is_absent_inside_transaction() {
            let mut store = store_at(0);
            store
                .set(
                    "k",
                    b"a".to_vec(),
                    SetOptions {
                        ttl_ms: Some(10),
                        ..Default::default()
                    },
                )
                .unwrap();
            store.begin();

            store.clock().advance(10);

            assert_eq!(store.get("k"), Ok(None));
            assert_eq!(store.delete("k"), Ok(false));
            assert_eq!(
                store
                    .set("k", b"b".to_vec(), SetOptions::default())
                    .unwrap()
                    .version,
                1
            );
        }
    }

    mod nested {
        use super::*;

        #[test]
        fn inner_layer_reads_outer_and_base() {
            let mut store = store_at(0);
            store
                .set("base", b"b".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("outer", b"o".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();

            store
                .set("inner", b"i".to_vec(), SetOptions::default())
                .unwrap();

            assert_eq!(store.get("base").unwrap().unwrap().value, b"b".to_vec());
            assert_eq!(store.get("outer").unwrap().unwrap().value, b"o".to_vec());
            assert_eq!(store.get("inner").unwrap().unwrap().value, b"i".to_vec());
            assert_eq!(store.len(), 3);
        }

        #[test]
        fn inner_overwrite_increments_outer_version() {
            let mut store = store_at(0);
            store
                .set("k", b"v1".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("k", b"v2".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();

            let meta = store
                .set("k", b"v3".to_vec(), SetOptions::default())
                .unwrap();

            assert_eq!(meta.version, 3);
        }

        #[test]
        fn inner_delete_shadows_outer_and_base() {
            let mut store = store_at(0);
            store
                .set("base", b"b".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("outer", b"o".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();

            assert_eq!(store.delete("base"), Ok(true));
            assert_eq!(store.delete("outer"), Ok(true));

            assert_eq!(store.get("base"), Ok(None));
            assert_eq!(store.get("outer"), Ok(None));
            assert!(store.is_empty());
        }

        #[test]
        fn inner_set_revives_key_deleted_in_outer_layer() {
            let mut store = store_at(0);
            store
                .set("k", b"base".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store.delete("k").unwrap();
            store.begin();

            let meta = store
                .set("k", b"inner".to_vec(), SetOptions::default())
                .unwrap();

            assert_eq!(meta.version, 1);
            assert_eq!(store.get("k").unwrap().unwrap().value, b"inner".to_vec());

            store.rollback().unwrap();

            assert_eq!(store.get("k"), Ok(None));
        }

        #[test]
        fn inner_commit_then_outer_rollback_discards_everything() {
            let mut store = store_at(0);
            store
                .set("base", b"b".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("outer", b"o".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("inner", b"i".to_vec(), SetOptions::default())
                .unwrap();
            store.delete("base").unwrap();

            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 1);
            assert_eq!(store.get("inner").unwrap().unwrap().value, b"i".to_vec());
            assert_eq!(store.get("base"), Ok(None));

            store.rollback().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["base"]);
            assert_eq!(store.get("base").unwrap().unwrap().value, b"b".to_vec());
        }

        #[test]
        fn inner_rollback_then_outer_commit_keeps_only_outer() {
            let mut store = store_at(0);
            store
                .set("base", b"b".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("outer", b"o".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("inner", b"i".to_vec(), SetOptions::default())
                .unwrap();
            store
                .set("outer", b"o2".to_vec(), SetOptions::default())
                .unwrap();
            store.delete("base").unwrap();

            store.rollback().unwrap();

            assert_eq!(store.tx_depth(), 1);
            assert_eq!(store.get("inner"), Ok(None));
            assert_eq!(store.get("outer").unwrap().unwrap().value, b"o".to_vec());
            assert_eq!(store.get("base").unwrap().unwrap().value, b"b".to_vec());

            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["base", "outer"]);
            let outer = store.get("outer").unwrap().unwrap();
            assert_eq!(outer.value, b"o".to_vec());
            assert_eq!(outer.meta.version, 1);
        }

        #[test]
        fn full_commit_of_two_levels_reaches_base() {
            let mut store = store_at(0);
            store
                .set("base", b"b".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("outer", b"o".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("inner", b"i".to_vec(), SetOptions::default())
                .unwrap();
            store
                .set("outer", b"o2".to_vec(), SetOptions::default())
                .unwrap();
            store.delete("base").unwrap();

            store.commit().unwrap();
            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(
                keys_of(&store.scan_prefix("", None)),
                vec!["inner", "outer"]
            );
            let outer = store.get("outer").unwrap().unwrap();
            assert_eq!(outer.value, b"o2".to_vec());
            assert_eq!(outer.meta.version, 2);
            assert_eq!(store.get("base"), Ok(None));
        }

        #[test]
        fn three_levels_full_commit() {
            let mut store = store_at(0);
            store
                .set("k", b"0".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("k", b"1".to_vec(), SetOptions::default())
                .unwrap();
            store
                .set("a", b"a".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store
                .set("k", b"2".to_vec(), SetOptions::default())
                .unwrap();
            store.delete("a").unwrap();
            store.begin();
            store
                .set("k", b"3".to_vec(), SetOptions::default())
                .unwrap();
            store
                .set("c", b"c".to_vec(), SetOptions::default())
                .unwrap();

            assert_eq!(store.tx_depth(), 3);
            assert_eq!(store.get("k").unwrap().unwrap().meta.version, 4);

            store.commit().unwrap();
            store.commit().unwrap();
            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["c", "k"]);
            let k = store.get("k").unwrap().unwrap();
            assert_eq!(k.value, b"3".to_vec());
            assert_eq!(k.meta.version, 4);
        }

        #[test]
        fn three_levels_middle_rollback_discards_committed_inner() {
            let mut store = store_at(0);
            store.begin();
            store.set("l1", vec![1], SetOptions::default()).unwrap();
            store.begin();
            store.set("l2", vec![2], SetOptions::default()).unwrap();
            store.begin();
            store.set("l3", vec![3], SetOptions::default()).unwrap();
            store.delete("l1").unwrap();

            assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["l2", "l3"]);

            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 2);
            assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["l2", "l3"]);

            store.rollback().unwrap();

            assert_eq!(store.tx_depth(), 1);
            assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["l1"]);
            assert_eq!(store.len(), 1);

            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["l1"]);
        }

        #[test]
        fn three_levels_innermost_rollback_keeps_lower_layers() {
            let mut store = store_at(0);
            store.set("base", vec![0], SetOptions::default()).unwrap();
            store.begin();
            store.set("l1", vec![1], SetOptions::default()).unwrap();
            store.begin();
            store.set("l2", vec![2], SetOptions::default()).unwrap();
            store.begin();
            store.delete("base").unwrap();
            store.delete("l1").unwrap();
            store.delete("l2").unwrap();

            assert!(store.is_empty());

            store.rollback().unwrap();

            assert_eq!(store.tx_depth(), 2);
            assert_eq!(
                keys_of(&store.scan_prefix("", None)),
                vec!["base", "l1", "l2"]
            );

            store.commit().unwrap();
            store.commit().unwrap();

            assert_eq!(
                keys_of(&store.scan_prefix("", None)),
                vec!["base", "l1", "l2"]
            );
        }

        #[test]
        fn outer_rollback_after_full_inner_commits_restores_base() {
            let mut store = store_at(0);
            store
                .set("k", b"base".to_vec(), SetOptions::default())
                .unwrap();
            store.begin();
            store.begin();
            store.begin();
            store
                .set("k", b"deep".to_vec(), SetOptions::default())
                .unwrap();
            store
                .set("x", b"x".to_vec(), SetOptions::default())
                .unwrap();

            store.commit().unwrap();
            store.commit().unwrap();
            store.rollback().unwrap();

            assert_eq!(store.tx_depth(), 0);
            let k = store.get("k").unwrap().unwrap();
            assert_eq!(k.value, b"base".to_vec());
            assert_eq!(k.meta.version, 1);
            assert_eq!(store.get("x"), Ok(None));
        }
    }
}

mod clock_and_error {
    use super::*;

    mod clocks {
        use super::*;

        #[test]
        fn system_clock_returns_plausible_epoch_millis() {
            let clock = SystemClock;
            let jan_1_2020_ms = 1_577_836_800_000;

            let first = clock.now_ms();
            let second = clock.now_ms();

            assert!(first > jan_1_2020_ms);
            assert!(second >= first);
        }

        #[test]
        fn system_clock_works_with_store() {
            let mut store = KvStore::new(SystemClock);

            let meta = store
                .set(
                    "k",
                    b"v".to_vec(),
                    SetOptions {
                        ttl_ms: Some(60_000),
                        ..Default::default()
                    },
                )
                .unwrap();

            assert!(meta.expires_at_ms.unwrap() > 1_577_836_800_000);
            assert!(store.get("k").unwrap().is_some());
        }

        #[test]
        fn manual_clock_new_advance_and_set() {
            let clock = ManualClock::new(10);

            assert_eq!(clock.now_ms(), 10);

            clock.advance(5);
            assert_eq!(clock.now_ms(), 15);

            clock.set(3);
            assert_eq!(clock.now_ms(), 3);
        }

        #[test]
        fn manual_clock_advance_saturates() {
            let clock = ManualClock::new(u64::MAX - 1);

            clock.advance(10);

            assert_eq!(clock.now_ms(), u64::MAX);
        }

        #[test]
        fn clocks_are_usable_as_shared_trait_objects() {
            let clocks: Vec<std::sync::Arc<dyn Clock>> = vec![
                std::sync::Arc::new(ManualClock::new(7)),
                std::sync::Arc::new(SystemClock),
            ];

            let manual = std::sync::Arc::clone(&clocks[0]);
            let reading = std::thread::spawn(move || manual.now_ms()).join().unwrap();

            assert_eq!(reading, 7);
            assert!(clocks[1].now_ms() > 1_577_836_800_000);
        }
    }

    mod errors {
        use super::*;

        fn all_variants() -> Vec<StoreError> {
            vec![
                StoreError::EmptyKey,
                StoreError::NoActiveTransaction,
                StoreError::VersionMismatch {
                    key: "vk".to_string(),
                    expected: 3,
                    actual: Some(4),
                },
                StoreError::KeyAlreadyExists {
                    key: "dup".to_string(),
                },
                StoreError::KeyNotFound {
                    key: "nf".to_string(),
                },
            ]
        }

        #[test]
        fn display_is_non_empty_and_distinct_per_variant() {
            let messages: Vec<String> = all_variants()
                .iter()
                .map(|error| error.to_string())
                .collect();

            for message in &messages {
                assert!(!message.trim().is_empty());
            }

            for (i, a) in messages.iter().enumerate() {
                for b in &messages[i + 1..] {
                    assert_ne!(a, b);
                }
            }
        }

        #[test]
        fn implements_std_error() {
            let boxed: Box<dyn std::error::Error> = Box::new(StoreError::KeyNotFound {
                key: "nf".to_string(),
            });

            assert_eq!(
                boxed.to_string(),
                StoreError::KeyNotFound {
                    key: "nf".to_string()
                }
                .to_string()
            );
            assert!(boxed.source().is_none());
        }

        #[test]
        fn errors_are_cloneable_and_comparable() {
            let original = StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: Some(2),
            };

            let copy = original.clone();

            assert_eq!(original, copy);
            assert_ne!(original, StoreError::EmptyKey);
        }
    }
}
