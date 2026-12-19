use p2_kv_store::{Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError};

fn write(store: &mut KvStore<ManualClock>, key: &str, value: &[u8]) -> EntryMeta {
    store
        .set(key, value.to_vec(), SetOptions::default())
        .unwrap()
}

fn write_for(store: &mut KvStore<ManualClock>, key: &str, ttl_ms: u64) -> EntryMeta {
    store
        .set(
            key,
            vec![42],
            SetOptions {
                ttl_ms: Some(ttl_ms),
                ..SetOptions::default()
            },
        )
        .unwrap()
}

fn mismatch(key: &str, expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: key.into(),
        expected,
        actual,
    }
}

mod basic_operations {
    use super::*;

    #[test]
    fn store_overwrite_delete_and_recreate_byte_values() {
        let mut store = KvStore::new(ManualClock::new(10));
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.delete("key"), Ok(false));

        let meta = write(&mut store, "key", &[0, 255, 17]);
        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None,
            }
        );
        let mut entry = store.get("key").unwrap().unwrap();
        assert_eq!(
            entry,
            Entry {
                key: "key".into(),
                value: vec![0, 255, 17],
                meta,
            }
        );
        entry.value.clear();
        assert_eq!(store.get("key").unwrap().unwrap().value, [0, 255, 17]);
        assert!(!store.is_empty());

        assert_eq!(write(&mut store, "key", b"").version, 2);
        assert_eq!(write(&mut store, "other", b"other").version, 1);
        assert!(store.get("key").unwrap().unwrap().value.is_empty());
        assert_eq!(store.len(), 2);

        assert_eq!(store.delete("key"), Ok(true));
        assert_eq!(store.delete("key"), Ok(false));
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.len(), 1);
        assert_eq!(write(&mut store, "key", b"again").version, 1);
    }

    #[test]
    fn reject_empty_keys_before_checking_conditions() {
        let mut store = KvStore::new(ManualClock::new(0));
        let options = SetOptions {
            ttl_ms: Some(0),
            expected_version: Some(1),
            only_if_absent: true,
            only_if_present: true,
        };

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(store.set("", vec![], options), Err(StoreError::EmptyKey));
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expire_at_the_boundary_and_restart_the_version() {
        let mut store = KvStore::new(ManualClock::new(100));
        assert_eq!(write(&mut store, "temporary", b"old").version, 1);
        assert_eq!(
            write_for(&mut store, "temporary", 10),
            EntryMeta {
                version: 2,
                expires_at_ms: Some(110),
            }
        );

        store.clock().advance(9);
        assert_eq!(store.get("temporary").unwrap().unwrap().value, [42]);
        assert_eq!(store.len(), 1);
        assert_eq!(store.purge_expired(), 0);

        store.clock().advance(1);
        assert_eq!(store.get("temporary"), Ok(None));
        assert_eq!(store.delete("temporary"), Ok(false));
        assert!(store.is_empty());
        assert_eq!(write(&mut store, "temporary", b"new").version, 1);
        assert_eq!(store.get("temporary").unwrap().unwrap().value, b"new");
    }

    #[test]
    fn expire_zero_ttl_immediately_and_saturate_deadlines() {
        let mut store = KvStore::new(ManualClock::new(u64::MAX - 2));
        assert_eq!(
            write_for(&mut store, "instant", 0).expires_at_ms,
            Some(u64::MAX - 2)
        );
        assert_eq!(store.get("instant"), Ok(None));
        assert_eq!(
            write_for(&mut store, "saturated", 50).expires_at_ms,
            Some(u64::MAX)
        );
        assert_eq!(write(&mut store, "permanent", b"value").expires_at_ms, None);
        assert_eq!(store.len(), 2);

        store.clock().advance(u64::MAX);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 1);
        assert!(store.get("permanent").unwrap().is_some());

        store.clock().set(0);
        assert_eq!(store.get("instant"), Ok(None));
        assert_eq!(store.get("saturated"), Ok(None));
    }

    #[test]
    fn replace_or_clear_a_live_deadline_on_overwrite() {
        let mut store = KvStore::new(ManualClock::new(0));
        write_for(&mut store, "key", 10);
        store.clock().set(5);
        assert_eq!(write_for(&mut store, "key", 10).expires_at_ms, Some(15));
        store.clock().set(10);
        assert_eq!(store.get("key").unwrap().unwrap().meta.version, 2);

        assert_eq!(write(&mut store, "key", b"permanent").expires_at_ms, None);
        store.clock().set(u64::MAX);
        assert_eq!(store.get("key").unwrap().unwrap().meta.version, 3);
    }

    #[test]
    fn purge_only_the_innermost_layer_and_reveal_its_parent() {
        let mut store = KvStore::new(ManualClock::new(0));
        write(&mut store, "shadowed", b"base");
        write(&mut store, "deleted", b"base");
        write_for(&mut store, "base-expired", 1);

        store.begin();
        write(&mut store, "shadowed", b"parent");
        write_for(&mut store, "parent-expired", 1);
        store.begin();
        write_for(&mut store, "shadowed", 1);
        write_for(&mut store, "inner-expired", 1);
        write_for(&mut store, "inner-live", 2);
        assert_eq!(store.delete("deleted"), Ok(true));

        store.clock().set(1);
        assert_eq!(store.get("shadowed"), Ok(None));
        assert_eq!(store.len(), 1);
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.get("shadowed").unwrap().unwrap().value, b"parent");
        assert_eq!(store.get("deleted"), Ok(None));
        assert_eq!(store.len(), 2);

        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("shadowed").unwrap().unwrap().value, b"base");
        assert!(store.get("deleted").unwrap().is_some());
    }
}

mod conditional_operations {
    use super::*;

    #[test]
    fn apply_set_checks_in_order_without_changing_failed_writes() {
        let mut store = KvStore::new(ManualClock::new(0));
        let original = write_for(&mut store, "key", 10);
        let both = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(2),
            ttl_ms: Some(0),
        };
        let present = SetOptions {
            only_if_absent: false,
            ..both.clone()
        };
        let absent = SetOptions {
            only_if_present: false,
            expected_version: None,
            ttl_ms: None,
            ..both.clone()
        };
        let expected = SetOptions {
            expected_version: Some(2),
            ..SetOptions::default()
        };

        assert_eq!(
            store.set("key", vec![], both.clone()),
            Err(StoreError::KeyAlreadyExists { key: "key".into() })
        );
        assert_eq!(
            store.set("key", vec![], absent.clone()),
            Err(StoreError::KeyAlreadyExists { key: "key".into() })
        );
        assert_eq!(
            store.set("key", vec![], present.clone()),
            Err(mismatch("key", 2, Some(1)))
        );
        assert_eq!(
            store.get("key").unwrap().unwrap(),
            Entry {
                key: "key".into(),
                value: vec![42],
                meta: original,
            }
        );
        assert_eq!(
            store.set("missing", vec![], expected.clone()),
            Err(mismatch("missing", 2, None))
        );
        assert_eq!(
            store.set("missing", vec![], both.clone()),
            Err(StoreError::KeyNotFound {
                key: "missing".into()
            })
        );
        assert_eq!(store.get("missing"), Ok(None));

        store.clock().set(10);
        for options in [both, present] {
            assert_eq!(
                store.set("key", vec![], options),
                Err(StoreError::KeyNotFound { key: "key".into() })
            );
        }
        assert_eq!(
            store.set("key", vec![], expected),
            Err(mismatch("key", 2, None))
        );
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.set("missing", vec![1], absent).unwrap().version, 1);

        let matched = SetOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..SetOptions::default()
        };
        assert_eq!(store.set("missing", vec![2], matched).unwrap().version, 2);
        assert_eq!(store.get("missing").unwrap().unwrap().value, [2]);
    }

    #[test]
    fn insert_if_absent_over_an_expired_entry() {
        let mut store = KvStore::new(ManualClock::new(0));
        write(&mut store, "key", b"base");
        assert_eq!(write_for(&mut store, "key", 1).version, 2);
        store.clock().set(1);

        let options = SetOptions {
            only_if_absent: true,
            ..SetOptions::default()
        };
        assert_eq!(store.set("key", vec![7], options).unwrap().version, 1);
        assert_eq!(store.get("key").unwrap().unwrap().value, [7]);
    }

    #[test]
    fn delete_by_visible_version_including_transaction_changes() {
        let mut store = KvStore::new(ManualClock::new(0));
        assert_eq!(
            store.delete_if_version("key", 1),
            Err(mismatch("key", 1, None))
        );
        write(&mut store, "key", b"base");
        store.begin();
        assert_eq!(write_for(&mut store, "key", 5).version, 2);
        assert_eq!(
            store.delete_if_version("key", 1),
            Err(mismatch("key", 1, Some(2)))
        );
        assert_eq!(store.delete_if_version("key", 2), Ok(true));
        assert_eq!(
            store.delete_if_version("key", 1),
            Err(mismatch("key", 1, None))
        );
        store.rollback().unwrap();
        assert_eq!(store.get("key").unwrap().unwrap().value, b"base");

        write_for(&mut store, "key", 5);
        store.clock().set(5);
        assert_eq!(
            store.delete_if_version("key", 2),
            Err(mismatch("key", 2, None))
        );
        assert_eq!(store.purge_expired(), 1);
    }
}

mod prefix_scans {
    use super::*;

    #[test]
    fn sort_and_limit_live_entries_after_resolving_transaction_layers() {
        let mut store = KvStore::new(ManualClock::new(0));
        for key in ["app-z", "apply", "banana", "app-β", "äpp", "app-a", "app"] {
            write(&mut store, key, key.as_bytes());
        }
        write_for(&mut store, "app-expired", 1);
        store.clock().set(1);

        assert_eq!(
            keys(store.scan_prefix("", None)),
            ["app", "app-a", "app-z", "app-β", "apply", "banana", "äpp"]
        );
        assert_eq!(keys(store.scan_prefix("app", Some(2))), ["app", "app-a"]);
        assert!(store.scan_prefix("app", Some(0)).is_empty());
        assert!(store.scan_prefix("absent", None).is_empty());

        store.begin();
        assert_eq!(store.delete("app"), Ok(true));
        write(&mut store, "app-b", b"inserted");
        write(&mut store, "app-a", b"updated");
        store.begin();
        assert_eq!(store.delete("app-z"), Ok(true));
        write(&mut store, "app-c", b"inner");
        write_for(&mut store, "app-β", 0);

        let visible = store.scan_prefix("app", Some(3));
        assert_eq!(
            visible,
            [
                Entry {
                    key: "app-a".into(),
                    value: b"updated".to_vec(),
                    meta: EntryMeta {
                        version: 2,
                        expires_at_ms: None,
                    },
                },
                Entry {
                    key: "app-b".into(),
                    value: b"inserted".to_vec(),
                    meta: EntryMeta {
                        version: 1,
                        expires_at_ms: None,
                    },
                },
                Entry {
                    key: "app-c".into(),
                    value: b"inner".to_vec(),
                    meta: EntryMeta {
                        version: 1,
                        expires_at_ms: None,
                    },
                },
            ]
        );
        assert_eq!(
            keys(store.scan_prefix("app", None)),
            ["app-a", "app-b", "app-c", "apply"]
        );
        assert_eq!(store.len(), 6);
        assert!(!store.is_empty());
    }

    fn keys(entries: Vec<Entry>) -> Vec<String> {
        entries.into_iter().map(|entry| entry.key).collect()
    }
}

mod transactions {
    use super::*;

    #[test]
    fn reject_commit_and_rollback_without_an_active_layer() {
        let mut store = KvStore::new(ManualClock::new(0));
        write(&mut store, "key", b"base");

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().value, b"base");
    }

    #[test]
    fn persist_a_single_commit_and_discard_a_single_rollback() {
        let mut store = KvStore::new(ManualClock::new(0));
        write(&mut store, "key", b"base");
        store.begin();
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.delete("key"), Ok(true));
        assert!(store.is_empty());
        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().value, b"base");

        store.begin();
        assert_eq!(store.delete("key"), Ok(true));
        write(&mut store, "inserted", b"transaction");
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(
            store.get("inserted").unwrap().unwrap().value,
            b"transaction"
        );
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn discard_inner_commit_on_outer_rollback() {
        let mut store = KvStore::new(ManualClock::new(0));
        write(&mut store, "key", b"base");
        store.begin();
        assert_eq!(write(&mut store, "key", b"outer").version, 2);
        write(&mut store, "outer-only", b"outer");
        store.begin();
        assert_eq!(store.tx_depth(), 2);
        assert_eq!(store.delete("key"), Ok(true));
        assert_eq!(store.delete("outer-only"), Ok(true));
        assert!(store.is_empty());
        write(&mut store, "inner-only", b"inner");

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.get("outer-only"), Ok(None));
        assert_eq!(store.get("inner-only").unwrap().unwrap().value, b"inner");
        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("key").unwrap().unwrap().meta.version, 1);
        assert_eq!(store.get("outer-only"), Ok(None));
        assert_eq!(store.get("inner-only"), Ok(None));
    }

    #[test]
    fn commit_outer_changes_after_rolling_back_an_inner_layer() {
        let mut store = KvStore::new(ManualClock::new(0));
        write(&mut store, "key", b"base");
        store.begin();
        assert_eq!(store.delete("key"), Ok(true));
        write(&mut store, "other", b"outer");
        store.begin();
        assert_eq!(write(&mut store, "key", b"inner").version, 1);
        assert_eq!(store.delete("other"), Ok(true));
        assert_eq!(store.get("key").unwrap().unwrap().value, b"inner");

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.get("other").unwrap().unwrap().value, b"outer");
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.get("other").unwrap().unwrap().value, b"outer");
    }

    #[test]
    fn commit_three_layers_in_order_and_keep_original_deadlines() {
        let mut store = KvStore::new(ManualClock::new(0));
        write(&mut store, "deleted", b"base");
        store.begin();
        assert_eq!(write(&mut store, "key", b"outer").version, 1);
        store.begin();
        assert_eq!(write(&mut store, "key", b"middle").version, 2);
        store.begin();
        assert_eq!(store.tx_depth(), 3);
        assert_eq!(store.delete("deleted"), Ok(true));
        let meta = write_for(&mut store, "key", 5);
        assert_eq!(meta.version, 3);

        for remaining in [2, 1, 0] {
            store.clock().advance(1);
            store.commit().unwrap();
            assert_eq!(store.tx_depth(), remaining);
            assert_eq!(store.get("key").unwrap().unwrap().meta, meta);
            assert_eq!(store.get("deleted"), Ok(None));
        }

        store.clock().set(5);
        assert!(store.is_empty());
        assert_eq!(store.purge_expired(), 1);
    }
}

mod public_types {
    use super::*;
    use p2_kv_store::SystemClock;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn read_system_clock_in_epoch_milliseconds() {
        let epoch_ms = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        };
        let before = epoch_ms();
        let time = u128::from(SystemClock.now_ms());
        let after = epoch_ms();

        assert!((before..=after).contains(&time));
    }

    #[test]
    fn display_each_error_with_relevant_details() {
        fn display(error: &dyn std::error::Error) -> String {
            error.to_string().to_ascii_lowercase()
        }

        assert!(display(&StoreError::EmptyKey).contains("empty"));
        assert!(display(&StoreError::NoActiveTransaction).contains("transaction"));
        for error in [
            StoreError::KeyAlreadyExists {
                key: "example".into(),
            },
            StoreError::KeyNotFound {
                key: "example".into(),
            },
        ] {
            assert!(display(&error).contains("example"));
        }
        let missing = display(&mismatch("example", 27, None));
        let wrong = display(&mismatch("example", 27, Some(38)));
        for message in [&missing, &wrong] {
            assert!(message.contains("version"));
            assert!(message.contains("example"));
            assert!(message.contains("27"));
        }
        assert!(wrong.contains("38"));
        assert_ne!(missing, wrong);
    }
}
