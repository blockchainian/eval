use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

type Store = KvStore<ManualClock>;

fn new_store() -> Store {
    KvStore::new(ManualClock::new(100))
}

fn put(store: &mut Store, key: &str, byte: u8, ttl_ms: Option<u64>) -> EntryMeta {
    let options = SetOptions {
        ttl_ms,
        ..Default::default()
    };
    store.set(key, vec![byte], options).unwrap()
}

fn assert_view(store: &Store, expected: &[(&str, u8, u64)]) {
    assert_eq!(store.len(), expected.len());
    assert_eq!(store.is_empty(), expected.is_empty());

    let entries = store.scan_prefix("", None);
    assert_eq!(entries.len(), expected.len());
    for (entry, &(key, byte, version)) in entries.into_iter().zip(expected) {
        assert_eq!(entry.key, key);
        assert_eq!(entry.value, [byte]);
        assert_eq!(entry.meta.version, version);
        assert_eq!(store.get(key), Ok(Some(entry)));
    }
}

mod records {
    use super::*;

    #[test]
    fn store_bytes_and_restart_versions_after_delete() {
        let mut store = new_store();
        assert_view(&store, &[]);
        let entry = Entry {
            key: "a".into(),
            value: vec![0, 255, 128],
            meta: EntryMeta {
                version: 1,
                expires_at_ms: None,
            },
        };
        assert_eq!(
            store.set(
                entry.key.clone(),
                entry.value.clone(),
                SetOptions::default()
            ),
            Ok(entry.meta.clone())
        );
        assert_eq!(store.get("a"), Ok(Some(entry)));

        put(&mut store, "b", 1, None);
        put(&mut store, "a", 2, None);
        assert_view(&store, &[("a", 2, 2), ("b", 1, 1)]);
        assert_eq!(store.delete("a"), Ok(true));
        assert_eq!(store.delete("a"), Ok(false));
        assert_eq!(store.get("a"), Ok(None));
        assert_view(&store, &[("b", 1, 1)]);
        assert_eq!(put(&mut store, "a", 3, None).version, 1);
    }

    #[test]
    fn reject_empty_keys_before_checking_conditions() {
        let mut store = new_store();
        let options = SetOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..Default::default()
        };
        assert_eq!(store.set("", vec![], options), Err(StoreError::EmptyKey));
        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert_view(&store, &[]);
    }
}

mod expiration {
    use super::*;

    #[test]
    fn hide_at_deadline_and_purge_once() {
        let mut store = new_store();
        assert_eq!(put(&mut store, "a", 1, Some(5)).expires_at_ms, Some(105));
        assert_eq!(put(&mut store, "b", 2, Some(0)).expires_at_ms, Some(100));
        store.clock().advance(4);
        assert_view(&store, &[("a", 1, 1)]);
        assert_eq!(store.get("b"), Ok(None));

        store.clock().advance(1);
        assert_view(&store, &[]);
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.delete("a"), Ok(false));
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        store.clock().set(99);
        assert_view(&store, &[]);
    }

    #[test]
    fn saturate_deadlines_and_clear_ttl_on_overwrite() {
        let mut store = new_store();
        store.clock().set(u64::MAX - 1);
        let meta = put(&mut store, "a", 1, Some(2));
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        put(&mut store, "b", 2, Some(1));
        assert_eq!(put(&mut store, "b", 3, None).expires_at_ms, None);
        assert_view(&store, &[("a", 1, 1), ("b", 3, 2)]);

        store.clock().advance(2);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert_eq!(store.purge_expired(), 1);
        assert_view(&store, &[("b", 3, 2)]);
    }

    #[test]
    fn purge_only_the_current_layer_without_reviving_shadowed_values() {
        let mut store = new_store();
        put(&mut store, "base", 1, Some(1));
        put(&mut store, "key", 2, None);
        store.begin();
        put(&mut store, "outer", 3, Some(1));
        store.begin();
        put(&mut store, "key", 4, Some(1));
        store.clock().advance(1);
        assert_view(&store, &[]);
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_view(&store, &[]);

        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert_view(&store, &[]);
        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert_view(&store, &[("key", 2, 1)]);
    }
}

mod conditions {
    use super::*;

    #[test]
    fn check_presence_before_versions_and_preserve_failed_writes() {
        for state in ["missing", "expired", "live"] {
            let mut store = new_store();
            if state != "missing" {
                put(&mut store, "k", 1, Some(10));
                put(&mut store, "k", 2, Some(10));
            }
            if state == "expired" {
                store.clock().advance(10);
            }

            let live = state == "live";
            let original = store.get("k").unwrap();
            for (absent, present) in [(true, true), (true, false), (false, true), (false, false)] {
                let options = SetOptions {
                    only_if_absent: absent,
                    only_if_present: present,
                    expected_version: Some(7),
                    ttl_ms: None,
                };
                let key = "k".into();
                let error = if absent && live {
                    StoreError::KeyAlreadyExists { key }
                } else if present && !live {
                    StoreError::KeyNotFound { key }
                } else {
                    StoreError::VersionMismatch {
                        key,
                        expected: 7,
                        actual: live.then_some(2),
                    }
                };
                assert_eq!(store.set("k", vec![], options), Err(error));
                assert_eq!(store.get("k").unwrap(), original);
            }

            let options = SetOptions {
                only_if_absent: !live,
                only_if_present: live,
                expected_version: live.then_some(2),
                ttl_ms: Some(5),
            };
            let meta = store.set("k", vec![3], options).unwrap();
            assert_eq!(meta.expires_at_ms, Some(store.clock().now_ms() + 5));
            assert_view(&store, &[("k", 3, if live { 3 } else { 1 })]);
        }
    }

    #[test]
    fn delete_only_a_matching_live_version() {
        let mut store = new_store();
        let mismatch = |actual| {
            Err(StoreError::VersionMismatch {
                key: "k".into(),
                expected: 1,
                actual,
            })
        };
        assert_eq!(store.delete_if_version("k", 1), mismatch(None));
        put(&mut store, "k", 1, Some(0));
        assert_eq!(store.delete_if_version("k", 1), mismatch(None));
        put(&mut store, "k", 2, None);
        store.begin();
        put(&mut store, "k", 3, None);
        assert_eq!(store.delete_if_version("k", 1), mismatch(Some(2)));
        assert_view(&store, &[("k", 3, 2)]);
        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert_eq!(store.delete_if_version("k", 1), mismatch(None));
        store.commit().unwrap();
        assert_view(&store, &[]);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn scan_sorted_visible_keys_before_applying_limits() {
        let mut store = new_store();
        for key in ["ab", "a", "a0", "b", "aa", "A"] {
            put(&mut store, key, 1, None);
        }
        store.begin();
        assert_eq!(store.delete("a0"), Ok(true));
        put(&mut store, "aa", 2, Some(0));
        store.begin();
        put(&mut store, "ab", 3, None);
        put(&mut store, "aé", 4, None);
        assert_view(
            &store,
            &[
                ("A", 1, 1),
                ("a", 1, 1),
                ("ab", 3, 2),
                ("aé", 4, 1),
                ("b", 1, 1),
            ],
        );

        let expected = ["a", "ab", "aé"].map(|key| store.get(key).unwrap().unwrap());
        for (limit, count) in [(Some(0), 0), (Some(2), 2), (Some(9), 3), (None, 3)] {
            assert_eq!(store.scan_prefix("a", limit), expected[..count]);
        }
        assert!(store.scan_prefix("z", None).is_empty());
    }

    #[test]
    fn commit_inner_changes_then_roll_back_outer_changes() {
        let mut store = new_store();
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        put(&mut store, "a", 1, None);
        store.begin();
        put(&mut store, "a", 2, None);
        assert_view(&store, &[("a", 2, 2)]);
        store.begin();
        assert_eq!(store.tx_depth(), 2);
        assert_eq!(store.delete("a"), Ok(true));
        assert_eq!(store.get("a"), Ok(None));
        assert_view(&store, &[]);
        put(&mut store, "b", 3, None);
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 1);
        assert_view(&store, &[("b", 3, 1)]);
        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_view(&store, &[("a", 1, 1)]);
    }

    #[test]
    fn propagate_three_layers_or_discard_the_innermost_layer() {
        for commit in [true, false] {
            let mut store = new_store();
            put(&mut store, "a", 1, None);
            store.begin();
            put(&mut store, "b", 2, None);
            store.begin();
            store.delete("a").unwrap();
            store.begin();
            assert_eq!(store.tx_depth(), 3);
            let options = SetOptions {
                only_if_absent: true,
                ..Default::default()
            };
            store.set("a", vec![3], options).unwrap();
            put(&mut store, "b", 4, None);
            let inner = [("a", 3, 1), ("b", 4, 2)];
            assert_view(&store, &inner);

            let expected: &[(&str, u8, u64)] = if commit {
                store.commit().unwrap();
                &inner
            } else {
                store.rollback().unwrap();
                &[("b", 2, 1)]
            };
            for depth in [2, 1, 0] {
                assert_eq!(store.tx_depth(), depth);
                assert_view(&store, expected);
                if depth > 0 {
                    store.commit().unwrap();
                }
            }
        }
    }
}

mod utilities {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn report_unix_milliseconds() {
        let now = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        };
        let before = now();
        let timestamp = u128::from(SystemClock.now_ms());
        assert!((before..=now()).contains(&timestamp));
    }

    #[test]
    fn describe_errors_with_context() {
        let key = || "test-key".to_owned();
        for (error, details) in [
            (StoreError::EmptyKey, vec!["key"]),
            (StoreError::NoActiveTransaction, vec!["transaction"]),
            (
                StoreError::KeyAlreadyExists { key: key() },
                vec!["test-key"],
            ),
            (StoreError::KeyNotFound { key: key() }, vec!["test-key"]),
            (
                StoreError::VersionMismatch {
                    key: key(),
                    expected: 42,
                    actual: Some(13),
                },
                vec!["test-key", "42", "13"],
            ),
        ] {
            let error: &dyn std::error::Error = &error;
            let message = error.to_string().to_lowercase();
            for detail in details {
                assert!(message.contains(detail), "{message}");
            }
        }
    }
}
