use std::time::{SystemTime, UNIX_EPOCH};

use p2_kv_store::{Entry, ManualClock, PutOptions, Store, StoreError, WriteMeta};

fn manual_store(start_ms: u64) -> (Store, ManualClock) {
    let clock = ManualClock::new(start_ms);
    let store = Store::with_manual_clock(clock.clone());
    (store, clock)
}

fn put(store: &mut Store, key: &str, value: &str) -> WriteMeta {
    store.put(key, value, PutOptions::default()).unwrap()
}

fn put_ttl(store: &mut Store, key: &str, value: &str, ttl_ms: u64) -> WriteMeta {
    let options = PutOptions {
        ttl_ms: Some(ttl_ms),
        ..PutOptions::default()
    };
    store.put(key, value, options).unwrap()
}

fn read_value(store: &Store, key: &str) -> Option<Vec<u8>> {
    store.get(key).unwrap().map(|entry| entry.value)
}

fn scan_keys(store: &Store, prefix: &str, limit: Option<usize>) -> Vec<String> {
    let entries = store.scan_prefix(prefix, limit);
    entries.into_iter().map(|entry| entry.key).collect()
}

mod basics {
    use super::*;

    #[test]
    fn put_then_get_returns_full_entry() {
        let (mut store, _clock) = manual_store(0);

        let meta = store
            .put("blob", vec![0u8, 255, 7], PutOptions::default())
            .unwrap();

        assert_eq!(
            meta,
            WriteMeta {
                version: 1,
                expires_at: None
            }
        );
        assert_eq!(
            store.get("blob").unwrap(),
            Some(Entry {
                key: "blob".to_string(),
                value: vec![0, 255, 7],
                version: 1,
                expires_at: None,
            })
        );
        assert_eq!(store.get("missing").unwrap(), None);
    }

    #[test]
    fn overwrite_increments_version() {
        let (mut store, _clock) = manual_store(0);

        put(&mut store, "a", "one");
        let meta = put(&mut store, "a", "two");

        assert_eq!(meta.version, 2);
        assert_eq!(read_value(&store, "a"), Some(b"two".to_vec()));
    }

    #[test]
    fn delete_removes_key_and_resets_version() {
        let (mut store, _clock) = manual_store(0);
        put(&mut store, "a", "one");
        put(&mut store, "a", "two");

        assert_eq!(store.delete("a"), Ok(true));
        assert_eq!(store.delete("a"), Ok(false));

        assert_eq!(store.get("a").unwrap(), None);
        assert_eq!(put(&mut store, "a", "three").version, 1);
    }

    #[test]
    fn len_and_is_empty_track_live_keys() {
        let (mut store, _clock) = manual_store(0);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);

        put(&mut store, "a", "1");
        put(&mut store, "b", "2");
        put(&mut store, "a", "3");

        assert!(!store.is_empty());
        assert_eq!(store.len(), 2);
    }
}

mod empty_key {
    use super::*;

    #[test]
    fn rejected_by_reads_writes_and_deletes() {
        let (mut store, _clock) = manual_store(0);
        let failing_preconditions = PutOptions {
            if_present: true,
            expected_version: Some(3),
            ..PutOptions::default()
        };

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.put("", "x", failing_preconditions),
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
    fn entry_expires_exactly_at_boundary() {
        let (mut store, clock) = manual_store(1_000);
        let meta = put_ttl(&mut store, "a", "x", 50);
        assert_eq!(meta.expires_at, Some(1_050));

        clock.set_ms(1_049);
        assert_eq!(read_value(&store, "a"), Some(b"x".to_vec()));
        assert_eq!(store.len(), 1);

        clock.advance_ms(1);
        assert_eq!(store.get("a").unwrap(), None);
        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("a"), Ok(false));
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let (mut store, _clock) = manual_store(10);

        put_ttl(&mut store, "a", "x", 0);

        assert_eq!(store.get("a").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn expiry_and_clock_advance_saturate() {
        let (mut store, clock) = manual_store(u64::MAX - 10);

        let meta = put_ttl(&mut store, "a", "x", 100);
        assert_eq!(meta.expires_at, Some(u64::MAX));

        clock.advance_ms(100);
        assert_eq!(clock.now_ms(), u64::MAX);
        assert_eq!(store.now_ms(), u64::MAX);
        assert_eq!(store.get("a").unwrap(), None);
    }

    #[test]
    fn recreating_expired_key_restarts_at_version_one() {
        let (mut store, clock) = manual_store(0);
        put(&mut store, "a", "x");
        put_ttl(&mut store, "a", "y", 5);
        clock.advance_ms(5);

        let meta = put(&mut store, "a", "z");

        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at, None);
    }

    #[test]
    fn overwrite_without_ttl_clears_expiration() {
        let (mut store, clock) = manual_store(0);
        put_ttl(&mut store, "a", "x", 5);
        put(&mut store, "a", "y");

        clock.advance_ms(100);

        assert_eq!(read_value(&store, "a"), Some(b"y".to_vec()));
        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn purge_removes_only_expired_entries() {
        let (mut store, clock) = manual_store(0);
        put_ttl(&mut store, "a", "x", 5);
        put_ttl(&mut store, "b", "x", 6);
        put_ttl(&mut store, "c", "x", 100);
        put(&mut store, "d", "x");
        clock.advance_ms(6);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(scan_keys(&store, "", None), ["c", "d"]);
    }

    #[test]
    fn purge_in_transaction_leaves_outer_entries() {
        let (mut store, clock) = manual_store(0);
        put_ttl(&mut store, "outer", "x", 5);
        put(&mut store, "shadowed", "old");
        store.begin();
        put_ttl(&mut store, "shadowed", "new", 5);
        store.begin();
        put_ttl(&mut store, "child", "x", 5);
        store.commit().unwrap();
        clock.advance_ms(5);

        let purged = store.purge_expired();

        assert_eq!(purged, 2);
        assert_eq!(store.get("shadowed").unwrap(), None);
        store.commit().unwrap();
        assert_eq!(store.get("shadowed").unwrap(), None);
        assert_eq!(store.purge_expired(), 1);
    }
}

mod conditional_put {
    use super::*;

    fn options(if_absent: bool, if_present: bool, expected_version: Option<u64>) -> PutOptions {
        PutOptions {
            ttl_ms: None,
            if_absent,
            if_present,
            expected_version,
        }
    }

    fn mismatch(expected: u64, actual: Option<u64>) -> StoreError {
        StoreError::VersionMismatch {
            key: "a".to_string(),
            expected,
            actual,
        }
    }

    #[test]
    fn if_absent_succeeds_only_without_live_key() {
        let (mut store, _clock) = manual_store(0);

        let created = store.put("a", "x", options(true, false, None)).unwrap();
        let rejected = store.put("a", "y", options(true, false, None));

        assert_eq!(created.version, 1);
        assert_eq!(
            rejected,
            Err(StoreError::KeyExists {
                key: "a".to_string()
            })
        );
        assert_eq!(read_value(&store, "a"), Some(b"x".to_vec()));
    }

    #[test]
    fn if_present_succeeds_only_with_live_key() {
        let (mut store, _clock) = manual_store(0);

        let rejected = store.put("a", "x", options(false, true, None));
        assert_eq!(
            rejected,
            Err(StoreError::KeyNotFound {
                key: "a".to_string()
            })
        );
        assert!(store.is_empty());

        put(&mut store, "a", "x");
        let updated = store.put("a", "y", options(false, true, None)).unwrap();
        assert_eq!(updated.version, 2);
    }

    #[test]
    fn expected_version_must_match_live_version() {
        let (mut store, _clock) = manual_store(0);
        assert_eq!(
            store.put("a", "x", options(false, false, Some(1))),
            Err(mismatch(1, None))
        );
        put(&mut store, "a", "x");

        let stale = store.put("a", "y", options(false, false, Some(2)));
        assert_eq!(stale, Err(mismatch(2, Some(1))));
        assert_eq!(read_value(&store, "a"), Some(b"x".to_vec()));

        let updated = store.put("a", "z", options(false, false, Some(1))).unwrap();
        assert_eq!(updated.version, 2);
    }

    #[test]
    fn combined_preconditions_report_in_precedence_order() {
        let (mut store, _clock) = manual_store(0);

        assert_eq!(
            store.put("a", "x", options(true, true, Some(9))),
            Err(StoreError::KeyNotFound {
                key: "a".to_string()
            })
        );
        put(&mut store, "a", "x");

        assert_eq!(
            store.put("a", "y", options(true, true, Some(9))),
            Err(StoreError::KeyExists {
                key: "a".to_string()
            })
        );
        assert_eq!(
            store.put("a", "y", options(false, true, Some(9))),
            Err(mismatch(9, Some(1)))
        );
        assert_eq!(store.get("a").unwrap().unwrap().version, 1);
    }

    #[test]
    fn expired_key_counts_as_absent() {
        let (mut store, clock) = manual_store(0);
        put_ttl(&mut store, "a", "x", 5);
        clock.advance_ms(5);

        assert_eq!(
            store.put("a", "y", options(false, true, None)),
            Err(StoreError::KeyNotFound {
                key: "a".to_string()
            })
        );
        assert_eq!(
            store.put("a", "y", options(false, false, Some(1))),
            Err(mismatch(1, None))
        );
        let created = store.put("a", "y", options(true, false, None)).unwrap();
        assert_eq!(created.version, 1);
    }

    #[test]
    fn failed_put_preserves_value_and_expiration() {
        let (mut store, _clock) = manual_store(0);
        put_ttl(&mut store, "a", "x", 50);
        let before = store.get("a").unwrap();
        let rejected_options = PutOptions {
            ttl_ms: Some(0),
            expected_version: Some(7),
            ..PutOptions::default()
        };

        assert!(store.put("a", "y", rejected_options).is_err());

        assert_eq!(store.get("a").unwrap(), before);
    }
}

mod conditional_delete {
    use super::*;

    #[test]
    fn matching_version_removes_key() {
        let (mut store, _clock) = manual_store(0);
        put(&mut store, "a", "x");

        assert_eq!(store.delete_if_version("a", 1), Ok(true));
        assert_eq!(store.get("a").unwrap(), None);
    }

    #[test]
    fn mismatched_version_keeps_key() {
        let (mut store, _clock) = manual_store(0);
        put(&mut store, "a", "x");

        let result = store.delete_if_version("a", 2);

        assert_eq!(
            result,
            Err(StoreError::VersionMismatch {
                key: "a".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn absent_or_expired_key_is_a_mismatch() {
        let (mut store, clock) = manual_store(0);
        put_ttl(&mut store, "expired", "x", 5);
        clock.advance_ms(5);

        for key in ["absent", "expired"] {
            assert_eq!(
                store.delete_if_version(key, 1),
                Err(StoreError::VersionMismatch {
                    key: key.to_string(),
                    expected: 1,
                    actual: None,
                })
            );
        }
    }
}

mod prefix_scan {
    use super::*;

    fn seeded_store() -> (Store, ManualClock) {
        let (mut store, clock) = manual_store(0);
        for key in ["user:2", "admin", "user:10", "user:1", "zed"] {
            put(&mut store, key, key);
        }
        (store, clock)
    }

    #[test]
    fn orders_lexicographically_and_filters_by_prefix() {
        let (store, _clock) = seeded_store();

        assert_eq!(
            scan_keys(&store, "", None),
            ["admin", "user:1", "user:10", "user:2", "zed"]
        );
        assert_eq!(
            scan_keys(&store, "user:", None),
            ["user:1", "user:10", "user:2"]
        );
        assert!(scan_keys(&store, "none", None).is_empty());
    }

    #[test]
    fn applies_limit() {
        let (store, _clock) = seeded_store();

        assert!(scan_keys(&store, "", Some(0)).is_empty());
        assert_eq!(scan_keys(&store, "user:", Some(2)), ["user:1", "user:10"]);
        assert_eq!(scan_keys(&store, "z", Some(9)), ["zed"]);
    }

    #[test]
    fn skips_expired_entries_without_consuming_limit() {
        let (mut store, clock) = seeded_store();
        put_ttl(&mut store, "user:0", "x", 5);
        clock.advance_ms(5);

        assert_eq!(scan_keys(&store, "user:", Some(1)), ["user:1"]);
    }

    #[test]
    fn merges_uncommitted_writes_and_deletes() {
        let (mut store, _clock) = seeded_store();
        store.begin();
        store.delete("user:1").unwrap();
        put(&mut store, "user:2", "updated");
        store.begin();
        put(&mut store, "user:3", "new");

        let entries = store.scan_prefix("user:", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, ["user:10", "user:2", "user:3"]);
        assert_eq!(entries[1].value, b"updated");
        assert_eq!(scan_keys(&store, "user:", Some(1)), ["user:10"]);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn reads_own_writes_and_deletes_until_rollback() {
        let (mut store, _clock) = manual_store(0);
        put(&mut store, "kept", "base");

        store.begin();
        put(&mut store, "added", "x");
        store.delete("kept").unwrap();

        assert_eq!(store.depth(), 1);
        assert_eq!(read_value(&store, "added"), Some(b"x".to_vec()));
        assert_eq!(store.get("kept").unwrap(), None);
        assert_eq!(store.len(), 1);

        store.rollback().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(store.get("added").unwrap(), None);
        assert_eq!(read_value(&store, "kept"), Some(b"base".to_vec()));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn delete_shadows_outer_layers() {
        let (mut store, _clock) = manual_store(0);
        put(&mut store, "a", "base");
        store.begin();
        put(&mut store, "a", "outer");
        store.begin();

        assert_eq!(store.delete("a"), Ok(true));
        assert_eq!(store.delete("a"), Ok(false));
        assert_eq!(store.get("a").unwrap(), None);
        assert!(store.is_empty());
        assert_eq!(put(&mut store, "a", "again").version, 1);

        store.rollback().unwrap();
        assert_eq!(read_value(&store, "a"), Some(b"outer".to_vec()));
        assert_eq!(store.get("a").unwrap().unwrap().version, 2);
    }

    #[test]
    fn inner_commit_is_discarded_by_outer_rollback() {
        let (mut store, _clock) = manual_store(0);
        put(&mut store, "a", "base");
        store.begin();
        store.begin();
        put(&mut store, "a", "inner");
        put(&mut store, "b", "inner");

        store.commit().unwrap();
        assert_eq!(store.depth(), 1);
        assert_eq!(read_value(&store, "a"), Some(b"inner".to_vec()));

        store.rollback().unwrap();
        assert_eq!(read_value(&store, "a"), Some(b"base".to_vec()));
        assert_eq!(store.get("b").unwrap(), None);
    }

    #[test]
    fn inner_rollback_keeps_outer_changes_for_commit() {
        let (mut store, _clock) = manual_store(0);
        store.begin();
        put(&mut store, "a", "outer");
        store.begin();
        put(&mut store, "a", "inner");
        put(&mut store, "b", "inner");

        store.rollback().unwrap();
        store.commit().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(read_value(&store, "a"), Some(b"outer".to_vec()));
        assert_eq!(store.get("b").unwrap(), None);
    }

    #[test]
    fn full_commit_across_three_levels() {
        let (mut store, _clock) = manual_store(0);
        put(&mut store, "gone", "base");
        store.begin();
        put(&mut store, "a", "1");
        store.begin();
        put(&mut store, "b", "2");
        store.begin();
        store.delete("gone").unwrap();
        put(&mut store, "a", "3");
        assert_eq!(store.depth(), 3);
        assert_eq!(read_value(&store, "b"), Some(b"2".to_vec()));

        for _ in 0..3 {
            store.commit().unwrap();
        }

        assert_eq!(store.depth(), 0);
        assert_eq!(scan_keys(&store, "", None), ["a", "b"]);
        assert_eq!(read_value(&store, "a"), Some(b"3".to_vec()));
        assert_eq!(store.get("a").unwrap().unwrap().version, 2);
    }

    #[test]
    fn commit_and_rollback_require_active_transaction() {
        let (mut store, _clock) = manual_store(0);

        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.depth(), 0);
    }
}

mod system_clock {
    use super::*;

    fn unix_ms() -> u64 {
        let elapsed = SystemTime::now().duration_since(UNIX_EPOCH).unwrap();
        u64::try_from(elapsed.as_millis()).unwrap()
    }

    #[test]
    fn reports_unix_milliseconds() {
        let store = Store::new();

        let before = unix_ms();
        let now = store.now_ms();
        let after = unix_ms();

        assert!(before <= now && now <= after);
    }
}

mod error_display {
    use super::*;

    #[test]
    fn messages_include_context() {
        let mismatch = StoreError::VersionMismatch {
            key: "cfg".to_string(),
            expected: 41,
            actual: Some(73),
        };
        let exists = StoreError::KeyExists {
            key: "dup".to_string(),
        };
        let missing = StoreError::KeyNotFound {
            key: "ghost".to_string(),
        };
        let error: &dyn std::error::Error = &mismatch;

        let message = error.to_string();
        assert!(message.contains("cfg") && message.contains("41") && message.contains("73"));
        assert!(exists.to_string().contains("dup"));
        assert!(missing.to_string().contains("ghost"));
        assert!(!StoreError::EmptyKey.to_string().is_empty());
        assert!(!StoreError::NoActiveTransaction.to_string().is_empty());
    }
}
