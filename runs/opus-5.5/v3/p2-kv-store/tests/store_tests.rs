use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

mod clock {
    use super::*;

    #[test]
    fn report_initial_time_from_manual_clock() {
        let clock = ManualClock::new(1_000);

        assert_eq!(clock.now_ms(), 1_000);
    }

    #[test]
    fn advance_manual_clock() {
        let clock = ManualClock::new(1_000);

        clock.advance(250);
        assert_eq!(clock.now_ms(), 1_250);

        clock.advance(0);
        assert_eq!(clock.now_ms(), 1_250);
    }

    #[test]
    fn saturate_manual_clock_on_overflow() {
        let clock = ManualClock::new(u64::MAX - 5);

        clock.advance(100);

        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn set_manual_clock_directly() {
        let clock = ManualClock::new(1_000);

        clock.set(42);
        assert_eq!(clock.now_ms(), 42);

        clock.set(9_999);
        assert_eq!(clock.now_ms(), 9_999);
    }

    #[test]
    fn share_manual_clock_across_threads() {
        fn require_send_sync<T: Send + Sync>(_: &T) {}
        let clock = std::sync::Arc::new(ManualClock::new(0));
        require_send_sync(&*clock);

        let worker_clock = std::sync::Arc::clone(&clock);
        std::thread::spawn(move || {
            worker_clock.advance(7);
        })
        .join()
        .unwrap();

        assert_eq!(clock.now_ms(), 7);
    }

    #[test]
    fn report_plausible_unix_time_from_system_clock() {
        let clock = SystemClock;
        let jan_2020_ms = 1_577_836_800_000_u64;
        let jan_2100_ms = 4_102_444_800_000_u64;

        let first = clock.now_ms();
        let second = SystemClock::default().now_ms();

        assert!(first > jan_2020_ms, "system clock too small: {first}");
        assert!(first < jan_2100_ms, "system clock too large: {first}");
        assert!(second >= first);
    }

    #[test]
    fn run_store_on_system_clock() {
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

        let now = store.clock().now_ms();
        let expires_at = meta.expires_at_ms.unwrap();
        assert!(expires_at > now);
        assert!(expires_at <= now + 60_000);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v".to_vec());
    }

    #[test]
    fn expose_clock_through_store() {
        let store = KvStore::new(ManualClock::new(500));

        store.clock().advance(25);

        assert_eq!(store.clock().now_ms(), 525);
    }
}

mod errors {
    use super::*;

    #[test]
    fn format_every_variant_readably() {
        let errors = vec![
            StoreError::EmptyKey,
            StoreError::NoActiveTransaction,
            StoreError::VersionMismatch {
                key: "alpha".to_string(),
                expected: 2,
                actual: Some(3),
            },
            StoreError::KeyAlreadyExists {
                key: "beta".to_string(),
            },
            StoreError::KeyNotFound {
                key: "gamma".to_string(),
            },
        ];

        let messages: Vec<String> = errors.iter().map(|e| e.to_string()).collect();

        for message in &messages {
            assert!(!message.trim().is_empty());
        }
        for (i, a) in messages.iter().enumerate() {
            for b in messages.iter().skip(i + 1) {
                assert_ne!(a, b, "two variants share the same message");
            }
        }
    }

    #[test]
    fn mention_key_in_keyed_messages() {
        let mismatch_some = StoreError::VersionMismatch {
            key: "alpha".to_string(),
            expected: 2,
            actual: Some(3),
        };
        let mismatch_none = StoreError::VersionMismatch {
            key: "delta".to_string(),
            expected: 4,
            actual: None,
        };
        let exists = StoreError::KeyAlreadyExists {
            key: "beta".to_string(),
        };
        let missing = StoreError::KeyNotFound {
            key: "gamma".to_string(),
        };

        assert!(mismatch_some.to_string().contains("alpha"));
        assert!(mismatch_none.to_string().contains("delta"));
        assert!(exists.to_string().contains("beta"));
        assert!(missing.to_string().contains("gamma"));
    }

    #[test]
    fn implement_std_error() {
        let err = StoreError::KeyNotFound {
            key: "k".to_string(),
        };

        let as_dyn: &dyn std::error::Error = &err;
        let boxed: Box<dyn std::error::Error> = Box::new(err.clone());

        assert_eq!(as_dyn.to_string(), err.to_string());
        assert_eq!(boxed.to_string(), err.to_string());
    }
}

mod types {
    use super::*;

    #[test]
    fn default_set_options_to_unconditional_without_ttl() {
        let options = SetOptions::default();

        assert_eq!(
            options,
            SetOptions {
                ttl_ms: None,
                expected_version: None,
                only_if_absent: false,
                only_if_present: false,
            }
        );
    }

    #[test]
    fn compare_entries_by_value() {
        let entry = Entry {
            key: "k".to_string(),
            value: b"v".to_vec(),
            meta: EntryMeta {
                version: 1,
                expires_at_ms: None,
            },
        };

        let copy = entry.clone();

        assert_eq!(entry, copy);
    }
}

mod basic {
    use super::*;

    #[test]
    fn start_empty() {
        let store = KvStore::new(ManualClock::new(0));

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("missing").unwrap(), None);
    }

    #[test]
    fn set_and_get_entry() {
        let mut store = KvStore::new(ManualClock::new(0));

        let meta = store
            .set("k", b"hello".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None,
            }
        );
        assert_eq!(
            store.get("k").unwrap(),
            Some(Entry {
                key: "k".to_string(),
                value: b"hello".to_vec(),
                meta,
            })
        );
    }

    #[test]
    fn accept_string_keys_and_empty_values() {
        let mut store = KvStore::new(ManualClock::new(0));

        store
            .set(String::from("owned"), Vec::new(), SetOptions::default())
            .unwrap();

        let entry = store.get("owned").unwrap().unwrap();
        assert_eq!(entry.key, "owned");
        assert!(entry.value.is_empty());
    }

    #[test]
    fn increment_version_on_overwrite() {
        let mut store = KvStore::new(ManualClock::new(0));

        let first = store
            .set("k", b"a".to_vec(), SetOptions::default())
            .unwrap();
        let second = store
            .set("k", b"b".to_vec(), SetOptions::default())
            .unwrap();
        let third = store
            .set("k", b"c".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(first.version, 1);
        assert_eq!(second.version, 2);
        assert_eq!(third.version, 3);

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"c".to_vec());
        assert_eq!(entry.meta.version, 3);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn version_keys_independently() {
        let mut store = KvStore::new(ManualClock::new(0));

        store
            .set("a", b"1".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("a", b"2".to_vec(), SetOptions::default())
            .unwrap();
        let b_meta = store
            .set("b", b"1".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(b_meta.version, 1);
        assert_eq!(store.get("a").unwrap().unwrap().meta.version, 2);
    }

    #[test]
    fn delete_live_key() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"v".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(store.delete("k"), Ok(true));

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn return_false_when_deleting_absent_key() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"v".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(store.delete("other"), Ok(false));

        store.delete("k").unwrap();
        assert_eq!(store.delete("k"), Ok(false));
    }

    #[test]
    fn reset_version_after_delete() {
        let mut store = KvStore::new(ManualClock::new(0));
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
    fn count_live_keys() {
        let mut store = KvStore::new(ManualClock::new(0));

        store
            .set("a", b"1".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("b", b"2".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("c", b"3".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("a", b"4".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(store.len(), 3);
        assert!(!store.is_empty());

        store.delete("b").unwrap();
        assert_eq!(store.len(), 2);
    }
}

mod empty_key {
    use super::*;

    #[test]
    fn reject_empty_key_in_get() {
        let store = KvStore::new(ManualClock::new(0));

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
    }

    #[test]
    fn reject_empty_key_in_set() {
        let mut store = KvStore::new(ManualClock::new(0));

        let result = store.set("", b"v".to_vec(), SetOptions::default());

        assert_eq!(result, Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }

    #[test]
    fn reject_empty_key_before_other_set_checks() {
        let mut store = KvStore::new(ManualClock::new(0));

        let result = store.set(
            "",
            b"v".to_vec(),
            SetOptions {
                only_if_present: true,
                expected_version: Some(9),
                ..Default::default()
            },
        );

        assert_eq!(result, Err(StoreError::EmptyKey));
    }

    #[test]
    fn reject_empty_key_in_delete() {
        let mut store = KvStore::new(ManualClock::new(0));

        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
    }

    #[test]
    fn reject_empty_key_in_delete_if_version() {
        let mut store = KvStore::new(ManualClock::new(0));

        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    }

    #[test]
    fn reject_empty_key_inside_transaction() {
        let mut store = KvStore::new(ManualClock::new(0));
        store.begin();

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set("", b"v".to_vec(), SetOptions::default()),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }
}

mod ttl {
    use super::*;

    #[test]
    fn compute_expiry_from_clock() {
        let mut store = KvStore::new(ManualClock::new(1_000));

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

        assert_eq!(meta.expires_at_ms, Some(1_500));
        assert_eq!(
            store.get("k").unwrap().unwrap().meta.expires_at_ms,
            Some(1_500)
        );
    }

    #[test]
    fn saturate_expiry_on_overflow() {
        let mut store = KvStore::new(ManualClock::new(u64::MAX - 5));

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
        assert!(store.get("k").unwrap().is_some());
    }

    #[test]
    fn keep_entry_visible_before_expiry() {
        let mut store = KvStore::new(ManualClock::new(1_000));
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
    }

    #[test]
    fn expire_entry_exactly_at_boundary() {
        let mut store = KvStore::new(ManualClock::new(1_000));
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

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(store.scan_prefix("", None).is_empty());
    }

    #[test]
    fn keep_entry_expired_after_boundary() {
        let mut store = KvStore::new(ManualClock::new(1_000));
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

        store.clock().advance(10_000);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn expire_zero_ttl_immediately() {
        let mut store = KvStore::new(ManualClock::new(1_000));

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

        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, Some(1_000));
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn never_expire_without_ttl() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"v".to_vec(), SetOptions::default())
            .unwrap();

        store.clock().set(u64::MAX);

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.meta.expires_at_ms, None);
    }

    #[test]
    fn reset_version_when_recreating_expired_key() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"a".to_vec(), SetOptions::default())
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
        assert_eq!(store.get("k").unwrap().unwrap().meta.version, 2);

        store.clock().advance(10);
        let meta = store
            .set("k", b"c".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, None);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"c".to_vec());
    }

    #[test]
    fn reset_version_when_recreating_zero_ttl_key() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set(
                "k",
                b"a".to_vec(),
                SetOptions {
                    ttl_ms: Some(0),
                    ..Default::default()
                },
            )
            .unwrap();

        let meta = store
            .set("k", b"b".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn refresh_expiry_on_overwrite() {
        let mut store = KvStore::new(ManualClock::new(0));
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

        store.clock().advance(5);
        let meta = store
            .set(
                "k",
                b"b".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(meta.version, 2);
        assert_eq!(meta.expires_at_ms, Some(15));

        store.clock().advance(9);
        assert!(store.get("k").unwrap().is_some());

        store.clock().advance(1);
        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn clear_expiry_when_overwriting_without_ttl() {
        let mut store = KvStore::new(ManualClock::new(0));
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

        assert_eq!(meta.version, 2);
        assert_eq!(meta.expires_at_ms, None);
        assert!(store.get("k").unwrap().is_some());
    }

    #[test]
    fn return_false_when_deleting_expired_key() {
        let mut store = KvStore::new(ManualClock::new(0));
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
    fn hide_expired_keys_from_len() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("forever", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set(
                "short",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "long",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(20),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(store.len(), 3);

        store.clock().advance(10);
        assert_eq!(store.len(), 2);

        store.clock().advance(10);
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
    }
}

mod purge {
    use super::*;

    #[test]
    fn purge_expired_entries_from_base() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("forever", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set(
                "a",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "b",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "later",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..Default::default()
                },
            )
            .unwrap();

        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.len(), 2);
        assert!(store.get("forever").unwrap().is_some());
        assert!(store.get("later").unwrap().is_some());
        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn purge_nothing_when_nothing_expired() {
        let mut store = KvStore::new(ManualClock::new(0));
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

        store.clock().advance(9);

        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn purge_empty_store() {
        let mut store = KvStore::new(ManualClock::new(0));

        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn purge_entry_exactly_at_boundary() {
        let mut store = KvStore::new(ManualClock::new(100));
        store
            .set(
                "zero",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(0),
                    ..Default::default()
                },
            )
            .unwrap();

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn purge_only_innermost_layer_inside_transaction() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set(
                "base_exp",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();

        store.begin();
        store
            .set(
                "tx_exp",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set("tx_live", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 1);

        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.len(), 1);
        assert!(store.get("tx_live").unwrap().is_some());
    }

    #[test]
    fn purge_only_innermost_of_nested_layers() {
        let mut store = KvStore::new(ManualClock::new(0));

        store.begin();
        store
            .set(
                "outer_exp",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store.begin();
        store
            .set(
                "inner_exp_1",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set(
                "inner_exp_2",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(5),
                    ..Default::default()
                },
            )
            .unwrap();
        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 2);

        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert!(store.is_empty());
    }
}

mod conditional_set {
    use super::*;

    #[test]
    fn create_absent_key_with_only_if_absent() {
        let mut store = KvStore::new(ManualClock::new(0));

        let meta = store
            .set(
                "k",
                b"v".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    ..Default::default()
                },
            )
            .unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn reject_only_if_absent_on_live_key() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"old".to_vec(), SetOptions::default())
            .unwrap();

        let result = store.set(
            "k",
            b"new".to_vec(),
            SetOptions {
                only_if_absent: true,
                ..Default::default()
            },
        );

        assert_eq!(
            result,
            Err(StoreError::KeyAlreadyExists {
                key: "k".to_string(),
            })
        );
        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"old".to_vec());
        assert_eq!(entry.meta.version, 1);
    }

    #[test]
    fn allow_only_if_absent_on_expired_key() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set(
                "k",
                b"old".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store.clock().advance(10);

        let meta = store
            .set(
                "k",
                b"new".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    ..Default::default()
                },
            )
            .unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"new".to_vec());
    }

    #[test]
    fn reject_only_if_present_on_absent_key() {
        let mut store = KvStore::new(ManualClock::new(0));

        let result = store.set(
            "k",
            b"v".to_vec(),
            SetOptions {
                only_if_present: true,
                ..Default::default()
            },
        );

        assert_eq!(
            result,
            Err(StoreError::KeyNotFound {
                key: "k".to_string(),
            })
        );
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn update_live_key_with_only_if_present() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"old".to_vec(), SetOptions::default())
            .unwrap();

        let meta = store
            .set(
                "k",
                b"new".to_vec(),
                SetOptions {
                    only_if_present: true,
                    ..Default::default()
                },
            )
            .unwrap();

        assert_eq!(meta.version, 2);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"new".to_vec());
    }

    #[test]
    fn reject_only_if_present_on_expired_key() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set(
                "k",
                b"old".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store.clock().advance(10);

        let result = store.set(
            "k",
            b"new".to_vec(),
            SetOptions {
                only_if_present: true,
                ..Default::default()
            },
        );

        assert_eq!(
            result,
            Err(StoreError::KeyNotFound {
                key: "k".to_string(),
            })
        );
        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn update_with_matching_expected_version() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"a".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("k", b"b".to_vec(), SetOptions::default())
            .unwrap();

        let meta = store
            .set(
                "k",
                b"c".to_vec(),
                SetOptions {
                    expected_version: Some(2),
                    ..Default::default()
                },
            )
            .unwrap();

        assert_eq!(meta.version, 3);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"c".to_vec());
    }

    #[test]
    fn reject_mismatched_expected_version() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"a".to_vec(), SetOptions::default())
            .unwrap();

        let result = store.set(
            "k",
            b"b".to_vec(),
            SetOptions {
                expected_version: Some(5),
                ..Default::default()
            },
        );

        assert_eq!(
            result,
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 5,
                actual: Some(1),
            })
        );
        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"a".to_vec());
        assert_eq!(entry.meta.version, 1);
    }

    #[test]
    fn reject_expected_version_on_absent_key() {
        let mut store = KvStore::new(ManualClock::new(0));

        let result = store.set(
            "k",
            b"v".to_vec(),
            SetOptions {
                expected_version: Some(1),
                ..Default::default()
            },
        );

        assert_eq!(
            result,
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None,
            })
        );
        assert!(store.is_empty());
    }

    #[test]
    fn reject_expected_version_on_expired_key() {
        let mut store = KvStore::new(ManualClock::new(0));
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

        let result = store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                expected_version: Some(1),
                ..Default::default()
            },
        );

        assert_eq!(
            result,
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None,
            })
        );
        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn reject_both_flags_on_live_key_as_already_exists() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"v".to_vec(), SetOptions::default())
            .unwrap();

        let result = store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..Default::default()
            },
        );

        assert_eq!(
            result,
            Err(StoreError::KeyAlreadyExists {
                key: "k".to_string(),
            })
        );
    }

    #[test]
    fn reject_both_flags_on_absent_key_as_not_found() {
        let mut store = KvStore::new(ManualClock::new(0));

        let result = store.set(
            "k",
            b"v".to_vec(),
            SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..Default::default()
            },
        );

        assert_eq!(
            result,
            Err(StoreError::KeyNotFound {
                key: "k".to_string(),
            })
        );
        assert!(store.is_empty());
    }

    #[test]
    fn check_only_if_absent_before_expected_version() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"v".to_vec(), SetOptions::default())
            .unwrap();

        let result = store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                only_if_absent: true,
                expected_version: Some(7),
                ..Default::default()
            },
        );

        assert_eq!(
            result,
            Err(StoreError::KeyAlreadyExists {
                key: "k".to_string(),
            })
        );
    }

    #[test]
    fn check_expected_version_after_passing_only_if_absent() {
        let mut store = KvStore::new(ManualClock::new(0));

        let result = store.set(
            "k",
            b"v".to_vec(),
            SetOptions {
                only_if_absent: true,
                expected_version: Some(1),
                ..Default::default()
            },
        );

        assert_eq!(
            result,
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None,
            })
        );
        assert!(store.is_empty());
    }

    #[test]
    fn check_only_if_present_before_expected_version() {
        let mut store = KvStore::new(ManualClock::new(0));

        let result = store.set(
            "k",
            b"v".to_vec(),
            SetOptions {
                only_if_present: true,
                expected_version: Some(1),
                ..Default::default()
            },
        );

        assert_eq!(
            result,
            Err(StoreError::KeyNotFound {
                key: "k".to_string(),
            })
        );
    }

    #[test]
    fn check_expected_version_after_passing_only_if_present() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"v".to_vec(), SetOptions::default())
            .unwrap();

        let rejected = store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                only_if_present: true,
                expected_version: Some(3),
                ..Default::default()
            },
        );
        assert_eq!(
            rejected,
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 3,
                actual: Some(1),
            })
        );

        let accepted = store
            .set(
                "k",
                b"v3".to_vec(),
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(1),
                    ttl_ms: Some(50),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(
            accepted,
            EntryMeta {
                version: 2,
                expires_at_ms: Some(50),
            }
        );
    }

    #[test]
    fn leave_ttl_untouched_when_conditional_set_fails() {
        let mut store = KvStore::new(ManualClock::new(0));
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

        let result = store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                expected_version: Some(2),
                ..Default::default()
            },
        );
        store.clock().advance(10);

        assert!(result.is_err());
        assert_eq!(store.get("k").unwrap(), None);
    }
}

mod delete_if_version {
    use super::*;

    #[test]
    fn delete_on_matching_version() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"a".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("k", b"b".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(store.delete_if_version("k", 2), Ok(true));

        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn reject_mismatched_version() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"a".to_vec(), SetOptions::default())
            .unwrap();

        let result = store.delete_if_version("k", 2);

        assert_eq!(
            result,
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"a".to_vec());
    }

    #[test]
    fn reject_absent_key() {
        let mut store = KvStore::new(ManualClock::new(0));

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
    fn reject_expired_key() {
        let mut store = KvStore::new(ManualClock::new(0));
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
    fn reset_version_after_versioned_delete() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"a".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("k", b"b".to_vec(), SetOptions::default())
            .unwrap();

        store.delete_if_version("k", 2).unwrap();
        let meta = store
            .set("k", b"c".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(meta.version, 1);
    }
}

mod scan_prefix {
    use super::*;

    #[test]
    fn scan_all_live_keys_with_empty_prefix() {
        let mut store = KvStore::new(ManualClock::new(0));
        for key in ["delta", "alpha", "charlie", "bravo"] {
            store
                .set(key, key.as_bytes().to_vec(), SetOptions::default())
                .unwrap();
        }

        let entries = store.scan_prefix("", None);

        let keys: Vec<&str> = entries.iter().map(|e| e.key.as_str()).collect();
        assert_eq!(keys, vec!["alpha", "bravo", "charlie", "delta"]);
        assert_eq!(entries[0].value, b"alpha".to_vec());
        assert_eq!(entries[0].meta.version, 1);
    }

    #[test]
    fn scan_empty_store() {
        let store = KvStore::new(ManualClock::new(0));

        assert!(store.scan_prefix("", None).is_empty());
        assert!(store.scan_prefix("a", Some(10)).is_empty());
    }

    #[test]
    fn scan_matching_prefix_in_lexicographic_order() {
        let mut store = KvStore::new(ManualClock::new(0));
        for key in [
            "user:2", "admin:1", "user:10", "usera", "user:1", "use", "user:",
        ] {
            store
                .set(key, b"v".to_vec(), SetOptions::default())
                .unwrap();
        }

        let entries = store.scan_prefix("user:", None);

        let keys: Vec<&str> = entries.iter().map(|e| e.key.as_str()).collect();
        assert_eq!(keys, vec!["user:", "user:1", "user:10", "user:2"]);
    }

    #[test]
    fn return_nothing_for_unmatched_prefix() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("alpha", b"v".to_vec(), SetOptions::default())
            .unwrap();

        assert!(store.scan_prefix("beta", None).is_empty());
        assert!(store.scan_prefix("alphabet", None).is_empty());
    }

    #[test]
    fn return_empty_for_zero_limit() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("a", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("b", b"v".to_vec(), SetOptions::default())
            .unwrap();

        assert!(store.scan_prefix("", Some(0)).is_empty());
    }

    #[test]
    fn cap_results_at_limit() {
        let mut store = KvStore::new(ManualClock::new(0));
        for key in ["k3", "k1", "k4", "k2"] {
            store
                .set(key, b"v".to_vec(), SetOptions::default())
                .unwrap();
        }

        let two: Vec<String> = store
            .scan_prefix("k", Some(2))
            .into_iter()
            .map(|e| e.key)
            .collect();
        let many = store.scan_prefix("k", Some(100));

        assert_eq!(two, vec!["k1".to_string(), "k2".to_string()]);
        assert_eq!(many.len(), 4);
    }

    #[test]
    fn exclude_expired_keys() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k1", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set(
                "k2",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set("k3", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set(
                "k0",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(0),
                    ..Default::default()
                },
            )
            .unwrap();

        let before: Vec<String> = store
            .scan_prefix("k", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(before, vec!["k1", "k2", "k3"]);

        store.clock().advance(10);
        let after: Vec<String> = store
            .scan_prefix("k", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(after, vec!["k1", "k3"]);
    }

    #[test]
    fn apply_limit_after_skipping_expired_keys() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set(
                "k1",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(0),
                    ..Default::default()
                },
            )
            .unwrap();
        store
            .set("k2", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("k3", b"v".to_vec(), SetOptions::default())
            .unwrap();

        let keys: Vec<String> = store
            .scan_prefix("k", Some(2))
            .into_iter()
            .map(|e| e.key)
            .collect();

        assert_eq!(keys, vec!["k2", "k3"]);
    }

    #[test]
    fn merge_transactional_inserts_updates_and_deletes() {
        let mut store = KvStore::new(ManualClock::new(0));
        for key in ["user:1", "user:2", "user:3"] {
            store
                .set(key, b"base".to_vec(), SetOptions::default())
                .unwrap();
        }

        store.begin();
        store
            .set("user:2", b"tx".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("user:3").unwrap();
        store
            .set("user:4", b"tx".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("user:0", b"tx".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("other", b"tx".to_vec(), SetOptions::default())
            .unwrap();

        let entries = store.scan_prefix("user:", None);
        let summary: Vec<(&str, &[u8], u64)> = entries
            .iter()
            .map(|e| (e.key.as_str(), e.value.as_slice(), e.meta.version))
            .collect();
        assert_eq!(
            summary,
            vec![
                ("user:0", &b"tx"[..], 1),
                ("user:1", &b"base"[..], 1),
                ("user:2", &b"tx"[..], 2),
                ("user:4", &b"tx"[..], 1),
            ]
        );

        let limited: Vec<String> = store
            .scan_prefix("user:", Some(3))
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(limited, vec!["user:0", "user:1", "user:2"]);
    }

    #[test]
    fn merge_nested_transaction_layers_without_duplicates() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("a", b"base".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("b", b"base".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("a", b"l1".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("c", b"l1".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("a", b"l2".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("c").unwrap();
        store.delete("b").unwrap();
        store
            .set("d", b"l2".to_vec(), SetOptions::default())
            .unwrap();

        let entries = store.scan_prefix("", None);
        let summary: Vec<(&str, &[u8], u64)> = entries
            .iter()
            .map(|e| (e.key.as_str(), e.value.as_slice(), e.meta.version))
            .collect();
        assert_eq!(summary, vec![("a", &b"l2"[..], 3), ("d", &b"l2"[..], 1)]);

        store.rollback().unwrap();
        let keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(keys, vec!["a", "b", "c"]);
    }

    #[test]
    fn exclude_expired_transactional_writes() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k1", b"v".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set(
                "k2",
                b"v".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..Default::default()
                },
            )
            .unwrap();
        store.clock().advance(10);

        let keys: Vec<String> = store
            .scan_prefix("k", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(keys, vec!["k1"]);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn reject_commit_without_transaction() {
        let mut store = KvStore::new(ManualClock::new(0));

        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.tx_depth(), 0);
    }

    #[test]
    fn reject_rollback_without_transaction() {
        let mut store = KvStore::new(ManualClock::new(0));

        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.tx_depth(), 0);
    }

    #[test]
    fn reject_extra_commit_after_transactions_close() {
        let mut store = KvStore::new(ManualClock::new(0));
        store.begin();
        store.begin();

        store.commit().unwrap();
        store.rollback().unwrap();

        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn track_transaction_depth() {
        let mut store = KvStore::new(ManualClock::new(0));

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

    #[test]
    fn read_own_writes() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("base", b"v".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        let created = store
            .set("k", b"tx".to_vec(), SetOptions::default())
            .unwrap();
        let updated = store
            .set("base", b"tx".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(created.version, 1);
        assert_eq!(updated.version, 2);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"tx".to_vec());
        assert_eq!(store.get("base").unwrap().unwrap().value, b"tx".to_vec());
        assert_eq!(store.get("base").unwrap().unwrap().meta.version, 2);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn persist_writes_on_commit() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("a", b"base".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("b", b"base".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("a", b"tx".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("b").unwrap();
        store
            .set("c", b"tx".to_vec(), SetOptions::default())
            .unwrap();
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 0);
        let a = store.get("a").unwrap().unwrap();
        assert_eq!(a.value, b"tx".to_vec());
        assert_eq!(a.meta.version, 2);
        assert_eq!(store.get("b").unwrap(), None);
        assert_eq!(store.get("c").unwrap().unwrap().value, b"tx".to_vec());
        assert_eq!(store.len(), 2);

        let next = store
            .set("a", b"after".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(next.version, 3);
    }

    #[test]
    fn discard_writes_on_rollback() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("a", b"base".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("b", b"base".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("a", b"tx".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("b").unwrap();
        store
            .set("c", b"tx".to_vec(), SetOptions::default())
            .unwrap();
        store.rollback().unwrap();

        let a = store.get("a").unwrap().unwrap();
        assert_eq!(a.value, b"base".to_vec());
        assert_eq!(a.meta.version, 1);
        assert_eq!(store.get("b").unwrap().unwrap().value, b"base".to_vec());
        assert_eq!(store.get("c").unwrap(), None);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn shadow_base_entry_with_delete() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"base".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        assert_eq!(store.delete("k"), Ok(true));

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.delete("k"), Ok(false));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(store.scan_prefix("", None).is_empty());
    }

    #[test]
    fn reset_version_when_recreating_deleted_key_in_transaction() {
        let mut store = KvStore::new(ManualClock::new(0));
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

        store.commit().unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().meta.version, 1);
    }

    #[test]
    fn evaluate_conditions_against_transaction_view() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("base", b"v".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("new", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("base").unwrap();

        assert_eq!(
            store.set(
                "new",
                b"v2".to_vec(),
                SetOptions {
                    only_if_absent: true,
                    ..Default::default()
                },
            ),
            Err(StoreError::KeyAlreadyExists {
                key: "new".to_string(),
            })
        );
        assert_eq!(
            store.set(
                "base",
                b"v2".to_vec(),
                SetOptions {
                    only_if_present: true,
                    ..Default::default()
                },
            ),
            Err(StoreError::KeyNotFound {
                key: "base".to_string(),
            })
        );
        assert_eq!(
            store.delete_if_version("base", 1),
            Err(StoreError::VersionMismatch {
                key: "base".to_string(),
                expected: 1,
                actual: None,
            })
        );
        assert_eq!(store.delete_if_version("new", 1), Ok(true));
        assert!(store.is_empty());
    }

    #[test]
    fn match_base_version_in_transaction() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"a".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        let meta = store
            .set(
                "k",
                b"b".to_vec(),
                SetOptions {
                    expected_version: Some(1),
                    ..Default::default()
                },
            )
            .unwrap();

        assert_eq!(meta.version, 2);
        assert_eq!(
            store.delete_if_version("k", 1),
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: Some(2),
            })
        );
    }

    #[test]
    fn hide_base_entry_expiring_during_transaction() {
        let mut store = KvStore::new(ManualClock::new(0));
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

        store.begin();
        assert!(store.get("k").unwrap().is_some());
        store.clock().advance(10);

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert_eq!(store.delete("k"), Ok(false));
    }

    #[test]
    fn expire_transactional_write() {
        let mut store = KvStore::new(ManualClock::new(0));

        store.begin();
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
        store.commit().unwrap();
        store.clock().advance(10);

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.purge_expired(), 1);
    }
}

mod nested_transactions {
    use super::*;

    #[test]
    fn see_outer_writes_from_inner_layer() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("base", b"v".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("outer", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("inner", b"v".to_vec(), SetOptions::default())
            .unwrap();

        assert!(store.get("base").unwrap().is_some());
        assert!(store.get("outer").unwrap().is_some());
        assert!(store.get("inner").unwrap().is_some());
        assert_eq!(store.len(), 3);
    }

    #[test]
    fn discard_inner_commit_on_outer_rollback() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"base".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("outer", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("k", b"inner".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("inner", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"inner".to_vec());
        assert!(store.get("inner").unwrap().is_some());

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        let k = store.get("k").unwrap().unwrap();
        assert_eq!(k.value, b"base".to_vec());
        assert_eq!(k.meta.version, 1);
        assert_eq!(store.get("outer").unwrap(), None);
        assert_eq!(store.get("inner").unwrap(), None);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn keep_outer_writes_after_inner_rollback() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"base".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("outer", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("k", b"outer".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("k", b"inner".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("inner", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("outer").unwrap();
        store.rollback().unwrap();

        assert_eq!(store.get("k").unwrap().unwrap().value, b"outer".to_vec());
        assert!(store.get("outer").unwrap().is_some());
        assert_eq!(store.get("inner").unwrap(), None);

        store.commit().unwrap();
        let k = store.get("k").unwrap().unwrap();
        assert_eq!(k.value, b"outer".to_vec());
        assert_eq!(k.meta.version, 2);
        assert!(store.get("outer").unwrap().is_some());
        assert_eq!(store.get("inner").unwrap(), None);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn persist_everything_on_full_commit() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"base".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("doomed", b"base".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("k", b"outer".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("k", b"inner".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("doomed").unwrap();
        store
            .set("inner", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 0);
        let k = store.get("k").unwrap().unwrap();
        assert_eq!(k.value, b"inner".to_vec());
        assert_eq!(k.meta.version, 3);
        assert_eq!(store.get("doomed").unwrap(), None);
        assert!(store.get("inner").unwrap().is_some());
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn restore_versions_layer_by_layer() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"v1".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("k", b"v2".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("k", b"v3".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("k", b"v4".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().meta.version, 4);

        store.rollback().unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().meta.version, 3);

        store.rollback().unwrap();
        let k = store.get("k").unwrap().unwrap();
        assert_eq!(k.meta.version, 2);
        assert_eq!(k.value, b"v2".to_vec());

        store.commit().unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().meta.version, 2);
    }

    #[test]
    fn shadow_deletes_across_three_levels() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"base".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("k", b"l1".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        assert_eq!(store.delete("k"), Ok(true));
        store.begin();
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
        let recreated = store
            .set("k", b"l3".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(recreated.version, 1);

        store.rollback().unwrap();
        assert_eq!(store.get("k").unwrap(), None);

        store.rollback().unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().value, b"l1".to_vec());

        store.commit().unwrap();
        let k = store.get("k").unwrap().unwrap();
        assert_eq!(k.value, b"l1".to_vec());
        assert_eq!(k.meta.version, 2);
    }

    #[test]
    fn carry_committed_delete_into_parent_layer() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("k", b"base".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store.begin();
        store.delete("k").unwrap();
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("k").unwrap(), None);

        store.commit().unwrap();
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn commit_and_rollback_across_three_levels() {
        let mut store = KvStore::new(ManualClock::new(0));
        store
            .set("base", b"v".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("l1", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("l2", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("l3", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("base").unwrap();
        assert_eq!(store.len(), 3);

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 2);
        assert_eq!(store.get("base").unwrap(), None);
        assert!(store.get("l3").unwrap().is_some());

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 1);
        assert!(store.get("base").unwrap().is_some());
        assert!(store.get("l1").unwrap().is_some());
        assert_eq!(store.get("l2").unwrap(), None);
        assert_eq!(store.get("l3").unwrap(), None);

        store.commit().unwrap();
        let keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(keys, vec!["base", "l1"]);
    }

    #[test]
    fn persist_all_three_levels_on_full_commit() {
        let mut store = KvStore::new(ManualClock::new(0));

        store.begin();
        store
            .set("l1", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("l2", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store.begin();
        store
            .set("l3", b"v".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("l1", b"v2".to_vec(), SetOptions::default())
            .unwrap();
        store.commit().unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.len(), 3);
        let l1 = store.get("l1").unwrap().unwrap();
        assert_eq!(l1.value, b"v2".to_vec());
        assert_eq!(l1.meta.version, 2);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
    }
}
