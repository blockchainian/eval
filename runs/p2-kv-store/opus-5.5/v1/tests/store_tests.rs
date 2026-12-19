use p2_kv_store::{Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock};

const START_MS: u64 = 1_000;

fn new_store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(START_MS))
}

fn put(store: &mut KvStore<ManualClock>, key: &str, value: &[u8]) -> EntryMeta {
    store
        .set(key, value.to_vec(), SetOptions::default())
        .expect("plain set should succeed")
}

fn put_with_ttl(store: &mut KvStore<ManualClock>, key: &str, value: &[u8], ttl_ms: u64) -> EntryMeta {
    store
        .set(key, value.to_vec(), ttl(ttl_ms))
        .expect("set with ttl should succeed")
}

fn ttl(ttl_ms: u64) -> SetOptions {
    SetOptions {
        ttl_ms: Some(ttl_ms),
        ..SetOptions::default()
    }
}

fn if_absent() -> SetOptions {
    SetOptions {
        only_if_absent: true,
        ..SetOptions::default()
    }
}

fn if_present() -> SetOptions {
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

fn value_of(store: &KvStore<ManualClock>, key: &str) -> Option<Vec<u8>> {
    store.get(key).unwrap().map(|entry| entry.value)
}

fn version_of(store: &KvStore<ManualClock>, key: &str) -> Option<u64> {
    store.get(key).unwrap().map(|entry| entry.meta.version)
}

fn keys(entries: &[Entry]) -> Vec<String> {
    entries.iter().map(|entry| entry.key.clone()).collect()
}

fn mismatch(key: &str, expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: key.to_string(),
        expected,
        actual,
    }
}

mod basic {
    use super::*;

    #[test]
    fn new_store_is_empty() {
        let store = new_store();

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("missing").unwrap(), None);
    }

    #[test]
    fn set_then_get_returns_full_entry() {
        let mut store = new_store();

        let meta = put(&mut store, "alpha", b"one");

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None,
            }
        );
        assert_eq!(
            store.get("alpha").unwrap(),
            Some(Entry {
                key: "alpha".to_string(),
                value: b"one".to_vec(),
                meta: EntryMeta {
                    version: 1,
                    expires_at_ms: None,
                },
            })
        );
    }

    #[test]
    fn set_accepts_owned_string_key() {
        let mut store = new_store();

        store
            .set(String::from("owned"), b"v".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(value_of(&store, "owned"), Some(b"v".to_vec()));
    }

    #[test]
    fn set_stores_arbitrary_bytes() {
        let mut store = new_store();
        let bytes = vec![0u8, 255, 10, 0, 7];

        store.set("bin", bytes.clone(), SetOptions::default()).unwrap();

        assert_eq!(value_of(&store, "bin"), Some(bytes));
    }

    #[test]
    fn overwrite_increments_version_and_replaces_value() {
        let mut store = new_store();

        let first = put(&mut store, "k", b"a");
        let second = put(&mut store, "k", b"b");
        let third = put(&mut store, "k", b"c");

        assert_eq!(first.version, 1);
        assert_eq!(second.version, 2);
        assert_eq!(third.version, 3);
        assert_eq!(value_of(&store, "k"), Some(b"c".to_vec()));
        assert_eq!(version_of(&store, "k"), Some(3));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn versions_are_tracked_per_key() {
        let mut store = new_store();

        put(&mut store, "a", b"1");
        put(&mut store, "a", b"2");
        put(&mut store, "b", b"1");

        assert_eq!(version_of(&store, "a"), Some(2));
        assert_eq!(version_of(&store, "b"), Some(1));
    }

    #[test]
    fn delete_existing_key_returns_true_and_removes_it() {
        let mut store = new_store();
        put(&mut store, "k", b"v");

        assert_eq!(store.delete("k"), Ok(true));

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn delete_absent_key_returns_false() {
        let mut store = new_store();

        assert_eq!(store.delete("missing"), Ok(false));
    }

    #[test]
    fn delete_twice_returns_false_the_second_time() {
        let mut store = new_store();
        put(&mut store, "k", b"v");

        assert_eq!(store.delete("k"), Ok(true));
        assert_eq!(store.delete("k"), Ok(false));
    }

    #[test]
    fn recreating_deleted_key_resets_version_to_one() {
        let mut store = new_store();
        put(&mut store, "k", b"v1");
        put(&mut store, "k", b"v2");

        store.delete("k").unwrap();
        let meta = put(&mut store, "k", b"v3");

        assert_eq!(meta.version, 1);
        assert_eq!(version_of(&store, "k"), Some(1));
    }

    #[test]
    fn len_and_is_empty_track_inserts_and_deletes() {
        let mut store = new_store();

        put(&mut store, "a", b"1");
        put(&mut store, "b", b"2");
        put(&mut store, "a", b"3");

        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        store.delete("a").unwrap();
        store.delete("b").unwrap();

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn clock_accessor_returns_injected_clock() {
        let store = KvStore::new(ManualClock::new(42));

        assert_eq!(store.clock().now_ms(), 42);
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn get_rejects_empty_key() {
        let store = new_store();

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
    }

    #[test]
    fn set_rejects_empty_key_without_mutating() {
        let mut store = new_store();

        let result = store.set("", b"v".to_vec(), SetOptions::default());

        assert_eq!(result, Err(StoreError::EmptyKey));
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn set_empty_key_error_takes_precedence_over_other_options() {
        let mut store = new_store();
        let options = SetOptions {
            ttl_ms: Some(10),
            expected_version: Some(7),
            only_if_absent: true,
            only_if_present: true,
        };

        assert_eq!(store.set("", b"v".to_vec(), options), Err(StoreError::EmptyKey));
    }

    #[test]
    fn delete_rejects_empty_key() {
        let mut store = new_store();

        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
    }

    #[test]
    fn delete_if_version_rejects_empty_key() {
        let mut store = new_store();

        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    }

    #[test]
    fn empty_key_is_rejected_inside_transaction() {
        let mut store = new_store();
        store.begin();

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set("", b"v".to_vec(), SetOptions::default()),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn whitespace_key_is_not_empty() {
        let mut store = new_store();

        put(&mut store, " ", b"space");

        assert_eq!(value_of(&store, " "), Some(b"space".to_vec()));
    }
}

mod ttl {
    use super::*;

    #[test]
    fn set_without_ttl_never_expires() {
        let mut store = new_store();

        let meta = put(&mut store, "k", b"v");
        store.clock().advance(u64::MAX / 2);

        assert_eq!(meta.expires_at_ms, None);
        assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
    }

    #[test]
    fn set_with_ttl_records_absolute_expiry() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "k", b"v", 100);

        assert_eq!(meta.expires_at_ms, Some(START_MS + 100));
        assert_eq!(
            store.get("k").unwrap().unwrap().meta.expires_at_ms,
            Some(START_MS + 100)
        );
    }

    #[test]
    fn entry_is_visible_before_expiry() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", b"v", 100);

        store.clock().advance(99);

        assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn entry_expires_exactly_at_boundary() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", b"v", 100);

        store.clock().set(START_MS + 100);

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn entry_stays_expired_after_boundary() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", b"v", 100);

        store.clock().advance(500);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = new_store();

        let meta = put_with_ttl(&mut store, "k", b"v", 0);

        assert_eq!(meta.expires_at_ms, Some(START_MS));
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn ttl_addition_saturates_at_u64_max() {
        let mut store = KvStore::new(ManualClock::new(u64::MAX - 5));

        let meta = store.set("k", b"v".to_vec(), ttl(100)).unwrap();

        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert_eq!(store.get("k").unwrap().map(|entry| entry.value), Some(b"v".to_vec()));
    }

    #[test]
    fn recreating_expired_key_resets_version_to_one() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", b"v1", 10);
        put_with_ttl(&mut store, "k", b"v2", 10);
        assert_eq!(version_of(&store, "k"), Some(2));

        store.clock().advance(10);
        let meta = put(&mut store, "k", b"v3");

        assert_eq!(meta.version, 1);
        assert_eq!(value_of(&store, "k"), Some(b"v3".to_vec()));
    }

    #[test]
    fn overwrite_without_ttl_clears_expiry() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", b"v1", 10);

        let meta = put(&mut store, "k", b"v2");
        store.clock().advance(1_000);

        assert_eq!(meta.version, 2);
        assert_eq!(meta.expires_at_ms, None);
        assert_eq!(value_of(&store, "k"), Some(b"v2".to_vec()));
    }

    #[test]
    fn overwrite_with_ttl_uses_current_time() {
        let mut store = new_store();
        put(&mut store, "k", b"v1");

        store.clock().advance(50);
        let meta = put_with_ttl(&mut store, "k", b"v2", 20);

        assert_eq!(meta.version, 2);
        assert_eq!(meta.expires_at_ms, Some(START_MS + 70));
    }

    #[test]
    fn delete_of_expired_key_returns_false() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", b"v", 10);

        store.clock().advance(10);

        assert_eq!(store.delete("k"), Ok(false));
    }

    #[test]
    fn purge_expired_removes_only_expired_entries() {
        let mut store = new_store();
        put_with_ttl(&mut store, "short1", b"v", 10);
        put_with_ttl(&mut store, "short2", b"v", 20);
        put_with_ttl(&mut store, "long", b"v", 1_000);
        put(&mut store, "forever", b"v");

        store.clock().advance(20);

        assert_eq!(store.len(), 2);
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.len(), 2);
        assert_eq!(value_of(&store, "long"), Some(b"v".to_vec()));
        assert_eq!(value_of(&store, "forever"), Some(b"v".to_vec()));
    }

    #[test]
    fn purge_expired_returns_zero_when_nothing_expired() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", b"v", 10);
        put(&mut store, "forever", b"v");

        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn purge_expired_is_idempotent() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", b"v", 0);

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn purge_expired_on_empty_store_returns_zero() {
        let mut store = new_store();

        assert_eq!(store.purge_expired(), 0);
    }
}

mod conditional_set {
    use super::*;

    mod only_if_absent {
        use super::*;

        #[test]
        fn succeeds_on_absent_key() {
            let mut store = new_store();

            let meta = store.set("k", b"v".to_vec(), if_absent()).unwrap();

            assert_eq!(meta.version, 1);
            assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
        }

        #[test]
        fn fails_on_live_key_without_mutating() {
            let mut store = new_store();
            put(&mut store, "k", b"orig");

            let result = store.set("k", b"new".to_vec(), if_absent());

            assert_eq!(
                result,
                Err(StoreError::KeyAlreadyExists {
                    key: "k".to_string(),
                })
            );
            assert_eq!(value_of(&store, "k"), Some(b"orig".to_vec()));
            assert_eq!(version_of(&store, "k"), Some(1));
        }

        #[test]
        fn succeeds_on_expired_key_with_version_one() {
            let mut store = new_store();
            put_with_ttl(&mut store, "k", b"old", 10);
            put_with_ttl(&mut store, "k", b"old", 10);

            store.clock().advance(10);
            let meta = store.set("k", b"new".to_vec(), if_absent()).unwrap();

            assert_eq!(meta.version, 1);
            assert_eq!(value_of(&store, "k"), Some(b"new".to_vec()));
        }

        #[test]
        fn succeeds_on_deleted_key() {
            let mut store = new_store();
            put(&mut store, "k", b"old");
            store.delete("k").unwrap();

            let meta = store.set("k", b"new".to_vec(), if_absent()).unwrap();

            assert_eq!(meta.version, 1);
        }
    }

    mod only_if_present {
        use super::*;

        #[test]
        fn fails_on_absent_key_without_creating_it() {
            let mut store = new_store();

            let result = store.set("k", b"v".to_vec(), if_present());

            assert_eq!(
                result,
                Err(StoreError::KeyNotFound {
                    key: "k".to_string(),
                })
            );
            assert_eq!(store.get("k").unwrap(), None);
            assert_eq!(store.len(), 0);
        }

        #[test]
        fn succeeds_on_live_key_and_increments_version() {
            let mut store = new_store();
            put(&mut store, "k", b"old");

            let meta = store.set("k", b"new".to_vec(), if_present()).unwrap();

            assert_eq!(meta.version, 2);
            assert_eq!(value_of(&store, "k"), Some(b"new".to_vec()));
        }

        #[test]
        fn fails_on_expired_key() {
            let mut store = new_store();
            put_with_ttl(&mut store, "k", b"old", 10);

            store.clock().advance(10);
            let result = store.set("k", b"new".to_vec(), if_present());

            assert_eq!(
                result,
                Err(StoreError::KeyNotFound {
                    key: "k".to_string(),
                })
            );
            assert_eq!(store.get("k").unwrap(), None);
            assert_eq!(store.len(), 0);
        }
    }

    mod expected_version {
        use super::*;

        #[test]
        fn succeeds_on_matching_version() {
            let mut store = new_store();
            put(&mut store, "k", b"v1");
            put(&mut store, "k", b"v2");

            let meta = store.set("k", b"v3".to_vec(), expecting(2)).unwrap();

            assert_eq!(meta.version, 3);
            assert_eq!(value_of(&store, "k"), Some(b"v3".to_vec()));
        }

        #[test]
        fn fails_on_mismatched_version_without_mutating() {
            let mut store = new_store();
            put(&mut store, "k", b"v1");

            let result = store.set("k", b"v2".to_vec(), expecting(5));

            assert_eq!(result, Err(mismatch("k", 5, Some(1))));
            assert_eq!(value_of(&store, "k"), Some(b"v1".to_vec()));
            assert_eq!(version_of(&store, "k"), Some(1));
        }

        #[test]
        fn fails_on_absent_key_with_actual_none() {
            let mut store = new_store();

            let result = store.set("k", b"v".to_vec(), expecting(1));

            assert_eq!(result, Err(mismatch("k", 1, None)));
            assert_eq!(store.len(), 0);
        }

        #[test]
        fn fails_on_expired_key_with_actual_none() {
            let mut store = new_store();
            put_with_ttl(&mut store, "k", b"v", 10);

            store.clock().advance(10);
            let result = store.set("k", b"new".to_vec(), expecting(1));

            assert_eq!(result, Err(mismatch("k", 1, None)));
            assert_eq!(store.get("k").unwrap(), None);
        }
    }

    mod combined {
        use super::*;

        #[test]
        fn absent_check_runs_before_version_check() {
            let mut store = new_store();
            put(&mut store, "k", b"v");
            let options = SetOptions {
                only_if_absent: true,
                expected_version: Some(99),
                ..SetOptions::default()
            };

            let result = store.set("k", b"new".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyAlreadyExists {
                    key: "k".to_string(),
                })
            );
        }

        #[test]
        fn present_check_runs_before_version_check() {
            let mut store = new_store();
            let options = SetOptions {
                only_if_present: true,
                expected_version: Some(1),
                ..SetOptions::default()
            };

            let result = store.set("k", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyNotFound {
                    key: "k".to_string(),
                })
            );
        }

        #[test]
        fn version_check_still_applies_after_absent_check_passes() {
            let mut store = new_store();
            let options = SetOptions {
                only_if_absent: true,
                expected_version: Some(1),
                ..SetOptions::default()
            };

            let result = store.set("k", b"v".to_vec(), options);

            assert_eq!(result, Err(mismatch("k", 1, None)));
            assert_eq!(store.len(), 0);
        }

        #[test]
        fn present_with_matching_version_succeeds() {
            let mut store = new_store();
            put(&mut store, "k", b"v1");
            let options = SetOptions {
                only_if_present: true,
                expected_version: Some(1),
                ttl_ms: Some(30),
                ..SetOptions::default()
            };

            let meta = store.set("k", b"v2".to_vec(), options).unwrap();

            assert_eq!(meta.version, 2);
            assert_eq!(meta.expires_at_ms, Some(START_MS + 30));
        }

        #[test]
        fn present_with_mismatched_version_fails_without_mutating() {
            let mut store = new_store();
            put(&mut store, "k", b"v1");
            let options = SetOptions {
                only_if_present: true,
                expected_version: Some(2),
                ttl_ms: Some(1),
                ..SetOptions::default()
            };

            let result = store.set("k", b"v2".to_vec(), options);

            assert_eq!(result, Err(mismatch("k", 2, Some(1))));
            assert_eq!(
                store.get("k").unwrap().unwrap().meta,
                EntryMeta {
                    version: 1,
                    expires_at_ms: None,
                }
            );
        }

        #[test]
        fn both_flags_on_live_key_report_already_exists() {
            let mut store = new_store();
            put(&mut store, "k", b"v");
            let options = SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..SetOptions::default()
            };

            let result = store.set("k", b"new".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyAlreadyExists {
                    key: "k".to_string(),
                })
            );
            assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
        }

        #[test]
        fn both_flags_on_absent_key_report_not_found() {
            let mut store = new_store();
            let options = SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..SetOptions::default()
            };

            let result = store.set("k", b"v".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyNotFound {
                    key: "k".to_string(),
                })
            );
            assert_eq!(store.len(), 0);
        }

        #[test]
        fn both_flags_on_expired_key_report_not_found() {
            let mut store = new_store();
            put_with_ttl(&mut store, "k", b"v", 10);
            store.clock().advance(10);
            let options = SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..SetOptions::default()
            };

            let result = store.set("k", b"new".to_vec(), options);

            assert_eq!(
                result,
                Err(StoreError::KeyNotFound {
                    key: "k".to_string(),
                })
            );
        }
    }

    mod failed_set_preserves_state {
        use super::*;

        #[test]
        fn failed_set_keeps_value_version_expiry_and_len() {
            let mut store = new_store();
            put_with_ttl(&mut store, "k", b"orig", 100);
            put(&mut store, "other", b"x");
            let before = store.get("k").unwrap();

            let failures = [
                store.set("k", b"a".to_vec(), if_absent()),
                store.set("k", b"b".to_vec(), expecting(9)),
                store.set("missing", b"c".to_vec(), if_present()),
                store.set("missing", b"d".to_vec(), expecting(1)),
            ];

            assert!(failures.iter().all(|result| result.is_err()));
            assert_eq!(store.get("k").unwrap(), before);
            assert_eq!(store.get("missing").unwrap(), None);
            assert_eq!(store.len(), 2);
        }

        #[test]
        fn failed_set_does_not_bump_next_version() {
            let mut store = new_store();
            put(&mut store, "k", b"v1");

            store.set("k", b"x".to_vec(), expecting(7)).unwrap_err();
            let meta = put(&mut store, "k", b"v2");

            assert_eq!(meta.version, 2);
        }

        #[test]
        fn failed_set_inside_transaction_does_not_mutate_layer() {
            let mut store = new_store();
            put(&mut store, "k", b"base");
            store.begin();

            store.set("k", b"x".to_vec(), if_absent()).unwrap_err();
            store.set("new", b"x".to_vec(), if_present()).unwrap_err();

            assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
            assert_eq!(store.get("new").unwrap(), None);
            assert_eq!(store.len(), 1);

            store.commit().unwrap();

            assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
            assert_eq!(version_of(&store, "k"), Some(1));
            assert_eq!(store.len(), 1);
        }
    }
}

mod delete_if_version {
    use super::*;

    #[test]
    fn matching_version_deletes_key() {
        let mut store = new_store();
        put(&mut store, "k", b"v1");
        put(&mut store, "k", b"v2");

        assert_eq!(store.delete_if_version("k", 2), Ok(true));

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn mismatched_version_fails_without_deleting() {
        let mut store = new_store();
        put(&mut store, "k", b"v1");

        let result = store.delete_if_version("k", 3);

        assert_eq!(result, Err(mismatch("k", 3, Some(1))));
        assert_eq!(value_of(&store, "k"), Some(b"v1".to_vec()));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn absent_key_fails_with_actual_none() {
        let mut store = new_store();

        assert_eq!(store.delete_if_version("k", 1), Err(mismatch("k", 1, None)));
    }

    #[test]
    fn expired_key_fails_with_actual_none() {
        let mut store = new_store();
        put_with_ttl(&mut store, "k", b"v", 10);

        store.clock().advance(10);

        assert_eq!(store.delete_if_version("k", 1), Err(mismatch("k", 1, None)));
    }

    #[test]
    fn deleted_key_fails_with_actual_none() {
        let mut store = new_store();
        put(&mut store, "k", b"v");
        store.delete("k").unwrap();

        assert_eq!(store.delete_if_version("k", 1), Err(mismatch("k", 1, None)));
    }

    #[test]
    fn recreate_after_conditional_delete_starts_at_version_one() {
        let mut store = new_store();
        put(&mut store, "k", b"v1");
        put(&mut store, "k", b"v2");
        store.delete_if_version("k", 2).unwrap();

        let meta = put(&mut store, "k", b"v3");

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn checks_version_from_transaction_view() {
        let mut store = new_store();
        put(&mut store, "k", b"base");
        store.begin();
        put(&mut store, "k", b"tx");

        assert_eq!(store.delete_if_version("k", 1), Err(mismatch("k", 1, Some(2))));
        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert_eq!(store.get("k").unwrap(), None);

        store.rollback().unwrap();

        assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
    }
}

mod scan_prefix {
    use super::*;

    fn seed(store: &mut KvStore<ManualClock>) {
        put(store, "user:2", b"bob");
        put(store, "order:1", b"o1");
        put(store, "user:10", b"carol");
        put(store, "user:1", b"alice");
        put(store, "users", b"plural");
        put(store, "admin", b"root");
    }

    #[test]
    fn empty_prefix_returns_all_live_keys_sorted() {
        let mut store = new_store();
        seed(&mut store);

        let entries = store.scan_prefix("", None);

        assert_eq!(
            keys(&entries),
            vec!["admin", "order:1", "user:1", "user:10", "user:2", "users"]
        );
    }

    #[test]
    fn empty_store_returns_empty_vec() {
        let store = new_store();

        assert!(store.scan_prefix("", None).is_empty());
        assert!(store.scan_prefix("any", None).is_empty());
    }

    #[test]
    fn specific_prefix_filters_and_orders_lexicographically() {
        let mut store = new_store();
        seed(&mut store);

        let entries = store.scan_prefix("user:", None);

        assert_eq!(keys(&entries), vec!["user:1", "user:10", "user:2"]);
    }

    #[test]
    fn returns_full_entries() {
        let mut store = new_store();
        seed(&mut store);
        put(&mut store, "user:1", b"alice2");

        let entries = store.scan_prefix("user:1", None);

        assert_eq!(
            entries[0],
            Entry {
                key: "user:1".to_string(),
                value: b"alice2".to_vec(),
                meta: EntryMeta {
                    version: 2,
                    expires_at_ms: None,
                },
            }
        );
    }

    #[test]
    fn prefix_matching_whole_key_includes_it() {
        let mut store = new_store();
        seed(&mut store);

        let entries = store.scan_prefix("users", None);

        assert_eq!(keys(&entries), vec!["users"]);
    }

    #[test]
    fn unmatched_prefix_returns_empty() {
        let mut store = new_store();
        seed(&mut store);

        assert!(store.scan_prefix("zzz", None).is_empty());
    }

    #[test]
    fn limit_zero_returns_empty() {
        let mut store = new_store();
        seed(&mut store);

        assert!(store.scan_prefix("", Some(0)).is_empty());
    }

    #[test]
    fn limit_returns_first_n_in_order() {
        let mut store = new_store();
        seed(&mut store);

        let entries = store.scan_prefix("user", Some(2));

        assert_eq!(keys(&entries), vec!["user:1", "user:10"]);
    }

    #[test]
    fn limit_larger_than_matches_returns_all_matches() {
        let mut store = new_store();
        seed(&mut store);

        let entries = store.scan_prefix("user:", Some(100));

        assert_eq!(entries.len(), 3);
    }

    #[test]
    fn excludes_expired_keys() {
        let mut store = new_store();
        put_with_ttl(&mut store, "p:a", b"v", 10);
        put(&mut store, "p:b", b"v");
        put_with_ttl(&mut store, "p:c", b"v", 0);

        assert_eq!(keys(&store.scan_prefix("p:", None)), vec!["p:a", "p:b"]);

        store.clock().advance(10);

        assert_eq!(keys(&store.scan_prefix("p:", None)), vec!["p:b"]);
    }

    #[test]
    fn limit_counts_only_live_entries() {
        let mut store = new_store();
        put_with_ttl(&mut store, "p:a", b"v", 0);
        put(&mut store, "p:b", b"v");
        put(&mut store, "p:c", b"v");

        let entries = store.scan_prefix("p:", Some(1));

        assert_eq!(keys(&entries), vec!["p:b"]);
    }

    #[test]
    fn excludes_transactionally_deleted_keys() {
        let mut store = new_store();
        seed(&mut store);
        store.begin();

        store.delete("user:10").unwrap();

        assert_eq!(keys(&store.scan_prefix("user:", None)), vec!["user:1", "user:2"]);
    }

    #[test]
    fn includes_transactionally_inserted_and_updated_keys() {
        let mut store = new_store();
        seed(&mut store);
        store.begin();

        put(&mut store, "user:3", b"dave");
        put(&mut store, "user:1", b"alice-v2");
        let entries = store.scan_prefix("user:", None);

        assert_eq!(keys(&entries), vec!["user:1", "user:10", "user:2", "user:3"]);
        assert_eq!(entries[0].value, b"alice-v2".to_vec());
        assert_eq!(entries[0].meta.version, 2);
        assert_eq!(entries[3].meta.version, 1);
    }

    #[test]
    fn excludes_keys_expired_inside_transaction() {
        let mut store = new_store();
        store.begin();
        put_with_ttl(&mut store, "p:a", b"v", 5);
        put(&mut store, "p:b", b"v");

        store.clock().advance(5);

        assert_eq!(keys(&store.scan_prefix("p:", None)), vec!["p:b"]);
    }

    #[test]
    fn nested_transactions_produce_no_duplicates() {
        let mut store = new_store();
        put(&mut store, "k:1", b"base");
        put(&mut store, "k:2", b"base");
        store.begin();
        put(&mut store, "k:1", b"tx1");
        put(&mut store, "k:3", b"tx1");
        store.begin();
        put(&mut store, "k:1", b"tx2");
        put(&mut store, "k:3", b"tx2");
        put(&mut store, "k:2", b"tx2");

        let entries = store.scan_prefix("k:", None);

        assert_eq!(keys(&entries), vec!["k:1", "k:2", "k:3"]);
        assert!(entries.iter().all(|entry| entry.value == b"tx2".to_vec()));
        assert_eq!(entries[0].meta.version, 3);
        assert_eq!(entries[1].meta.version, 2);
        assert_eq!(entries[2].meta.version, 2);
    }

    #[test]
    fn nested_transactions_reflect_deletes_from_every_layer() {
        let mut store = new_store();
        put(&mut store, "k:1", b"base");
        put(&mut store, "k:2", b"base");
        store.begin();
        put(&mut store, "k:3", b"tx1");
        store.delete("k:1").unwrap();
        store.begin();
        store.delete("k:3").unwrap();
        put(&mut store, "k:4", b"tx2");

        assert_eq!(keys(&store.scan_prefix("k:", None)), vec!["k:2", "k:4"]);

        store.rollback().unwrap();

        assert_eq!(keys(&store.scan_prefix("k:", None)), vec!["k:2", "k:3"]);

        store.rollback().unwrap();

        assert_eq!(keys(&store.scan_prefix("k:", None)), vec!["k:1", "k:2"]);
    }

    #[test]
    fn recreated_key_after_delete_in_inner_layer_appears_once() {
        let mut store = new_store();
        put(&mut store, "k:1", b"base");
        store.begin();
        store.delete("k:1").unwrap();
        store.begin();
        put(&mut store, "k:1", b"again");

        let entries = store.scan_prefix("k:", None);

        assert_eq!(keys(&entries), vec!["k:1"]);
        assert_eq!(entries[0].value, b"again".to_vec());
        assert_eq!(entries[0].meta.version, 1);
    }

    #[test]
    fn limit_applies_after_merging_transaction_layers() {
        let mut store = new_store();
        put(&mut store, "k:1", b"base");
        put(&mut store, "k:3", b"base");
        store.begin();
        put(&mut store, "k:2", b"tx");
        store.delete("k:1").unwrap();

        assert_eq!(keys(&store.scan_prefix("k:", Some(1))), vec!["k:2"]);
        assert_eq!(keys(&store.scan_prefix("k:", Some(2))), vec!["k:2", "k:3"]);
    }
}

mod transactions {
    use super::*;

    mod depth_and_errors {
        use super::*;

        #[test]
        fn begin_commit_and_rollback_track_depth() {
            let mut store = new_store();

            store.begin();
            store.begin();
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
        fn commit_without_transaction_fails() {
            let mut store = new_store();

            assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
            assert_eq!(store.tx_depth(), 0);
        }

        #[test]
        fn rollback_without_transaction_fails() {
            let mut store = new_store();

            assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
            assert_eq!(store.tx_depth(), 0);
        }

        #[test]
        fn extra_commit_after_closing_all_transactions_fails() {
            let mut store = new_store();
            put(&mut store, "k", b"v");
            store.begin();
            store.commit().unwrap();

            assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
            assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
            assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
        }
    }

    mod single_level {
        use super::*;

        #[test]
        fn reads_own_writes() {
            let mut store = new_store();
            store.begin();

            let meta = put(&mut store, "k", b"v");

            assert_eq!(meta.version, 1);
            assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
            assert_eq!(store.len(), 1);
        }

        #[test]
        fn sees_base_entries() {
            let mut store = new_store();
            put(&mut store, "k", b"base");

            store.begin();

            assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
            assert_eq!(version_of(&store, "k"), Some(1));
        }

        #[test]
        fn commit_applies_writes_to_base() {
            let mut store = new_store();
            put(&mut store, "keep", b"base");
            put(&mut store, "gone", b"base");
            store.begin();

            put(&mut store, "keep", b"tx");
            put(&mut store, "new", b"tx");
            store.delete("gone").unwrap();
            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(value_of(&store, "keep"), Some(b"tx".to_vec()));
            assert_eq!(version_of(&store, "keep"), Some(2));
            assert_eq!(value_of(&store, "new"), Some(b"tx".to_vec()));
            assert_eq!(store.get("gone").unwrap(), None);
            assert_eq!(store.len(), 2);
        }

        #[test]
        fn rollback_discards_writes_and_deletes() {
            let mut store = new_store();
            put(&mut store, "keep", b"base");
            put(&mut store, "gone", b"base");
            store.begin();

            put(&mut store, "keep", b"tx");
            put(&mut store, "new", b"tx");
            store.delete("gone").unwrap();
            store.rollback().unwrap();

            assert_eq!(value_of(&store, "keep"), Some(b"base".to_vec()));
            assert_eq!(version_of(&store, "keep"), Some(1));
            assert_eq!(store.get("new").unwrap(), None);
            assert_eq!(value_of(&store, "gone"), Some(b"base".to_vec()));
            assert_eq!(store.len(), 2);
        }

        #[test]
        fn delete_shadows_base_entry() {
            let mut store = new_store();
            put(&mut store, "k", b"base");
            store.begin();

            assert_eq!(store.delete("k"), Ok(true));

            assert_eq!(store.get("k").unwrap(), None);
            assert_eq!(store.delete("k"), Ok(false));
            assert!(store.is_empty());
        }

        #[test]
        fn overwriting_base_key_increments_version() {
            let mut store = new_store();
            put(&mut store, "k", b"v1");
            put(&mut store, "k", b"v2");
            store.begin();

            let meta = put(&mut store, "k", b"v3");

            assert_eq!(meta.version, 3);
            assert_eq!(version_of(&store, "k"), Some(3));
        }

        #[test]
        fn recreating_key_after_delete_resets_version_to_one() {
            let mut store = new_store();
            put(&mut store, "k", b"v1");
            put(&mut store, "k", b"v2");
            store.begin();

            store.delete("k").unwrap();
            let meta = put(&mut store, "k", b"v3");

            assert_eq!(meta.version, 1);

            store.commit().unwrap();

            assert_eq!(version_of(&store, "k"), Some(1));
            assert_eq!(value_of(&store, "k"), Some(b"v3".to_vec()));
        }

        #[test]
        fn conditional_set_sees_transaction_state() {
            let mut store = new_store();
            put(&mut store, "k", b"base");
            store.begin();
            store.delete("k").unwrap();

            assert_eq!(
                store.set("k", b"x".to_vec(), if_present()),
                Err(StoreError::KeyNotFound {
                    key: "k".to_string(),
                })
            );
            assert_eq!(
                store.set("k", b"x".to_vec(), expecting(1)),
                Err(mismatch("k", 1, None))
            );

            let meta = store.set("k", b"y".to_vec(), if_absent()).unwrap();

            assert_eq!(meta.version, 1);
            assert_eq!(
                store.set("k", b"z".to_vec(), if_absent()),
                Err(StoreError::KeyAlreadyExists {
                    key: "k".to_string(),
                })
            );
        }

        #[test]
        fn expired_base_key_is_absent_inside_transaction() {
            let mut store = new_store();
            put_with_ttl(&mut store, "k", b"base", 10);
            put_with_ttl(&mut store, "k", b"base", 10);
            store.begin();

            store.clock().advance(10);

            assert_eq!(store.get("k").unwrap(), None);
            assert_eq!(store.len(), 0);
            assert_eq!(store.delete("k"), Ok(false));
            assert_eq!(store.delete_if_version("k", 2), Err(mismatch("k", 2, None)));

            let meta = store.set("k", b"new".to_vec(), if_absent()).unwrap();

            assert_eq!(meta.version, 1);
        }

        #[test]
        fn committed_entry_keeps_ttl() {
            let mut store = new_store();
            store.begin();
            put_with_ttl(&mut store, "k", b"v", 50);
            store.commit().unwrap();

            assert_eq!(
                store.get("k").unwrap().unwrap().meta.expires_at_ms,
                Some(START_MS + 50)
            );

            store.clock().advance(50);

            assert_eq!(store.get("k").unwrap(), None);
        }
    }

    mod nested {
        use super::*;

        #[test]
        fn depth_two_reads_through_all_layers() {
            let mut store = new_store();
            put(&mut store, "base", b"b");
            store.begin();
            put(&mut store, "outer", b"o");
            store.begin();
            put(&mut store, "inner", b"i");

            assert_eq!(value_of(&store, "base"), Some(b"b".to_vec()));
            assert_eq!(value_of(&store, "outer"), Some(b"o".to_vec()));
            assert_eq!(value_of(&store, "inner"), Some(b"i".to_vec()));
            assert_eq!(store.len(), 3);
        }

        #[test]
        fn inner_overwrite_increments_outer_version() {
            let mut store = new_store();
            put(&mut store, "k", b"v1");
            store.begin();
            put(&mut store, "k", b"v2");
            store.begin();

            let meta = put(&mut store, "k", b"v3");

            assert_eq!(meta.version, 3);

            store.commit().unwrap();

            assert_eq!(version_of(&store, "k"), Some(3));

            store.rollback().unwrap();

            assert_eq!(version_of(&store, "k"), Some(1));
            assert_eq!(value_of(&store, "k"), Some(b"v1".to_vec()));
        }

        #[test]
        fn inner_delete_shadows_outer_and_base_entries() {
            let mut store = new_store();
            put(&mut store, "from_base", b"b");
            store.begin();
            put(&mut store, "from_outer", b"o");
            store.begin();

            assert_eq!(store.delete("from_base"), Ok(true));
            assert_eq!(store.delete("from_outer"), Ok(true));

            assert_eq!(store.get("from_base").unwrap(), None);
            assert_eq!(store.get("from_outer").unwrap(), None);
            assert!(store.is_empty());

            store.rollback().unwrap();

            assert_eq!(value_of(&store, "from_base"), Some(b"b".to_vec()));
            assert_eq!(value_of(&store, "from_outer"), Some(b"o".to_vec()));
        }

        #[test]
        fn recreating_key_deleted_in_outer_layer_resets_version() {
            let mut store = new_store();
            put(&mut store, "k", b"v1");
            put(&mut store, "k", b"v2");
            store.begin();
            store.delete("k").unwrap();
            store.begin();

            let meta = put(&mut store, "k", b"v3");

            assert_eq!(meta.version, 1);
        }

        #[test]
        fn inner_commit_then_outer_rollback_leaves_base_unchanged() {
            let mut store = new_store();
            put(&mut store, "k", b"base");
            put(&mut store, "doomed", b"base");
            store.begin();
            store.begin();
            put(&mut store, "k", b"inner");
            put(&mut store, "added", b"inner");
            store.delete("doomed").unwrap();

            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 1);
            assert_eq!(value_of(&store, "k"), Some(b"inner".to_vec()));
            assert_eq!(value_of(&store, "added"), Some(b"inner".to_vec()));
            assert_eq!(store.get("doomed").unwrap(), None);

            store.rollback().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
            assert_eq!(version_of(&store, "k"), Some(1));
            assert_eq!(store.get("added").unwrap(), None);
            assert_eq!(value_of(&store, "doomed"), Some(b"base".to_vec()));
            assert_eq!(store.len(), 2);
        }

        #[test]
        fn inner_rollback_then_outer_commit_keeps_only_outer_writes() {
            let mut store = new_store();
            put(&mut store, "k", b"base");
            put(&mut store, "kept", b"base");
            store.begin();
            put(&mut store, "k", b"outer");
            store.begin();
            put(&mut store, "k", b"inner");
            put(&mut store, "inner_only", b"inner");
            store.delete("kept").unwrap();

            store.rollback().unwrap();

            assert_eq!(value_of(&store, "k"), Some(b"outer".to_vec()));
            assert_eq!(store.get("inner_only").unwrap(), None);
            assert_eq!(value_of(&store, "kept"), Some(b"base".to_vec()));

            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(value_of(&store, "k"), Some(b"outer".to_vec()));
            assert_eq!(version_of(&store, "k"), Some(2));
            assert_eq!(store.get("inner_only").unwrap(), None);
            assert_eq!(value_of(&store, "kept"), Some(b"base".to_vec()));
            assert_eq!(store.len(), 2);
        }

        #[test]
        fn depth_three_full_commit_applies_every_layer() {
            let mut store = new_store();
            put(&mut store, "k", b"v1");
            put(&mut store, "gone", b"base");
            store.begin();
            put(&mut store, "a", b"l1");
            put(&mut store, "k", b"v2");
            store.begin();
            put(&mut store, "b", b"l2");
            store.delete("gone").unwrap();
            store.begin();
            put(&mut store, "c", b"l3");
            put(&mut store, "k", b"v4");
            store.delete("a").unwrap();
            assert_eq!(store.tx_depth(), 3);

            store.commit().unwrap();
            store.commit().unwrap();
            store.commit().unwrap();

            assert_eq!(store.tx_depth(), 0);
            assert_eq!(keys(&store.scan_prefix("", None)), vec!["b", "c", "k"]);
            assert_eq!(value_of(&store, "k"), Some(b"v4".to_vec()));
            assert_eq!(version_of(&store, "k"), Some(3));
            assert_eq!(store.get("a").unwrap(), None);
            assert_eq!(store.get("gone").unwrap(), None);
            assert_eq!(store.len(), 3);
        }

        #[test]
        fn depth_three_middle_rollback_discards_committed_inner_layer() {
            let mut store = new_store();
            store.begin();
            put(&mut store, "l1", b"v");
            store.begin();
            put(&mut store, "l2", b"v");
            store.begin();
            put(&mut store, "l3", b"v");

            store.commit().unwrap();
            store.rollback().unwrap();
            store.commit().unwrap();

            assert_eq!(keys(&store.scan_prefix("", None)), vec!["l1"]);
        }

        #[test]
        fn inner_delete_committed_to_outer_then_committed_to_base() {
            let mut store = new_store();
            put(&mut store, "k", b"base");
            store.begin();
            store.begin();
            store.delete("k").unwrap();

            store.commit().unwrap();

            assert_eq!(store.get("k").unwrap(), None);

            store.commit().unwrap();

            assert_eq!(store.get("k").unwrap(), None);
            assert!(store.is_empty());
        }
    }

    mod counting {
        use super::*;

        #[test]
        fn len_reflects_writes_and_deletes_across_layers() {
            let mut store = new_store();
            put(&mut store, "a", b"base");
            put(&mut store, "b", b"base");
            store.begin();

            put(&mut store, "c", b"tx1");
            assert_eq!(store.len(), 3);

            store.delete("a").unwrap();
            assert_eq!(store.len(), 2);

            put(&mut store, "b", b"tx1");
            assert_eq!(store.len(), 2);

            store.begin();
            store.delete("c").unwrap();
            assert_eq!(store.len(), 1);

            put(&mut store, "a", b"tx2");
            assert_eq!(store.len(), 2);

            store.delete("missing").unwrap();
            assert_eq!(store.len(), 2);

            store.rollback().unwrap();
            assert_eq!(store.len(), 2);

            store.commit().unwrap();
            assert_eq!(store.len(), 2);
            assert_eq!(keys(&store.scan_prefix("", None)), vec!["b", "c"]);
        }

        #[test]
        fn is_empty_follows_transaction_view() {
            let mut store = new_store();
            put(&mut store, "only", b"base");
            store.begin();

            store.delete("only").unwrap();
            assert!(store.is_empty());

            put(&mut store, "fresh", b"tx");
            assert!(!store.is_empty());

            store.rollback().unwrap();
            assert!(!store.is_empty());
            assert_eq!(store.len(), 1);
        }

        #[test]
        fn len_excludes_entries_expired_inside_transaction() {
            let mut store = new_store();
            put_with_ttl(&mut store, "base_ttl", b"v", 10);
            store.begin();
            put_with_ttl(&mut store, "tx_ttl", b"v", 10);
            put(&mut store, "tx_forever", b"v");
            assert_eq!(store.len(), 3);

            store.clock().advance(10);

            assert_eq!(store.len(), 1);
        }
    }

    mod purge {
        use super::*;

        #[test]
        fn purge_inside_transaction_only_clears_innermost_layer() {
            let mut store = new_store();
            put_with_ttl(&mut store, "base_ttl", b"v", 10);
            store.begin();
            put_with_ttl(&mut store, "outer_ttl", b"v", 10);
            store.begin();
            put_with_ttl(&mut store, "inner_ttl1", b"v", 10);
            put_with_ttl(&mut store, "inner_ttl2", b"v", 10);
            put(&mut store, "inner_forever", b"v");

            store.clock().advance(10);

            assert_eq!(store.purge_expired(), 2);
            assert_eq!(store.purge_expired(), 0);
            assert_eq!(keys(&store.scan_prefix("", None)), vec!["inner_forever"]);

            store.rollback().unwrap();

            assert_eq!(store.purge_expired(), 1);

            store.rollback().unwrap();

            assert_eq!(store.purge_expired(), 1);
            assert_eq!(store.purge_expired(), 0);
        }

        #[test]
        fn purge_inside_transaction_returns_zero_when_layer_has_nothing_expired() {
            let mut store = new_store();
            put_with_ttl(&mut store, "base_ttl", b"v", 0);
            store.begin();
            put(&mut store, "tx_forever", b"v");

            assert_eq!(store.purge_expired(), 0);

            store.commit().unwrap();

            assert_eq!(store.purge_expired(), 1);
            assert_eq!(value_of(&store, "tx_forever"), Some(b"v".to_vec()));
        }

        #[test]
        fn purge_inside_transaction_does_not_resurrect_shadowed_outer_value() {
            let mut store = new_store();
            put(&mut store, "k", b"base");
            store.begin();
            put_with_ttl(&mut store, "k", b"tx", 10);
            store.clock().advance(10);

            assert_eq!(store.purge_expired(), 1);
            assert_eq!(store.get("k").unwrap(), None);

            store.commit().unwrap();

            assert_eq!(store.get("k").unwrap(), None);
            assert!(store.is_empty());
        }
    }
}

mod clock {
    use super::*;

    const JAN_1_2020_MS: u64 = 1_577_836_800_000;

    #[test]
    fn manual_clock_starts_at_initial_value() {
        let clock = ManualClock::new(123);

        assert_eq!(clock.now_ms(), 123);
    }

    #[test]
    fn manual_clock_advance_adds_delta() {
        let clock = ManualClock::new(100);

        clock.advance(50);
        clock.advance(25);

        assert_eq!(clock.now_ms(), 175);
    }

    #[test]
    fn manual_clock_advance_saturates() {
        let clock = ManualClock::new(u64::MAX - 1);

        clock.advance(10);

        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn manual_clock_set_overrides_time_in_both_directions() {
        let clock = ManualClock::new(100);

        clock.set(5_000);
        assert_eq!(clock.now_ms(), 5_000);

        clock.set(10);
        assert_eq!(clock.now_ms(), 10);
    }

    #[test]
    fn clocks_are_send_and_sync() {
        fn assert_send_sync<T: Send + Sync>() {}

        assert_send_sync::<ManualClock>();
        assert_send_sync::<SystemClock>();
    }

    #[test]
    fn clock_works_as_trait_object() {
        let manual = ManualClock::new(7);
        let clocks: [&dyn Clock; 2] = [&manual, &SystemClock];

        assert_eq!(clocks[0].now_ms(), 7);
        assert!(clocks[1].now_ms() > JAN_1_2020_MS);
    }

    #[test]
    fn system_clock_returns_plausible_epoch_millis() {
        let clock = SystemClock;

        assert!(clock.now_ms() > JAN_1_2020_MS);
    }

    #[test]
    fn system_clock_is_non_decreasing() {
        let clock = SystemClock::default();

        let first = clock.now_ms();
        let second = clock.now_ms();

        assert!(second >= first);
    }

    #[test]
    fn store_with_system_clock_computes_expiry_from_now() {
        let mut store = KvStore::new(SystemClock);
        let before = store.clock().now_ms();

        let meta = store
            .set("k", b"v".to_vec(), ttl(60_000))
            .unwrap();
        let after = store.clock().now_ms();

        let expires_at = meta.expires_at_ms.unwrap();
        assert!(expires_at >= before + 60_000);
        assert!(expires_at <= after + 60_000);
        assert_eq!(store.get("k").unwrap().map(|entry| entry.value), Some(b"v".to_vec()));
    }
}

mod errors {
    use super::*;

    #[test]
    fn version_mismatch_display_mentions_key_and_versions() {
        let message = mismatch("alpha", 3, Some(5)).to_string();

        assert!(message.contains("alpha"), "{message}");
        assert!(message.contains('3'), "{message}");
        assert!(message.contains('5'), "{message}");
    }

    #[test]
    fn version_mismatch_without_actual_mentions_key_and_expected() {
        let message = mismatch("beta", 42, None).to_string();

        assert!(message.contains("beta"), "{message}");
        assert!(message.contains("42"), "{message}");
    }

    #[test]
    fn key_already_exists_display_mentions_key() {
        let error = StoreError::KeyAlreadyExists {
            key: "gamma".to_string(),
        };

        assert!(error.to_string().contains("gamma"));
    }

    #[test]
    fn key_not_found_display_mentions_key() {
        let error = StoreError::KeyNotFound {
            key: "delta".to_string(),
        };

        assert!(error.to_string().contains("delta"));
    }

    #[test]
    fn unit_variants_have_distinct_non_empty_messages() {
        let empty_key = StoreError::EmptyKey.to_string();
        let no_tx = StoreError::NoActiveTransaction.to_string();

        assert!(!empty_key.trim().is_empty());
        assert!(!no_tx.trim().is_empty());
        assert_ne!(empty_key, no_tx);
    }

    #[test]
    fn implements_std_error() {
        let error: Box<dyn std::error::Error> = Box::new(StoreError::EmptyKey);

        assert!(error.source().is_none());
        assert!(!error.to_string().is_empty());
    }

    #[test]
    fn errors_are_cloneable_and_comparable() {
        let error = mismatch("k", 1, None);

        assert_eq!(error.clone(), error);
        assert_ne!(error, mismatch("k", 1, Some(1)));
    }
}
