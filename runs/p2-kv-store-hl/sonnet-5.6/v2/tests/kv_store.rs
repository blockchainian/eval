use p2_kv_store::{Clock, KvError, KvStore, ManualClock, SetOptions, SystemClock};

const START_MS: u64 = 1_000;

fn manual_store() -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(START_MS))
}

fn ttl(ttl_ms: u64) -> SetOptions {
    SetOptions {
        ttl_ms: Some(ttl_ms),
        ..SetOptions::default()
    }
}

fn only_if_absent() -> SetOptions {
    SetOptions {
        only_if_absent: true,
        ..SetOptions::default()
    }
}

fn only_if_present() -> SetOptions {
    SetOptions {
        only_if_present: true,
        ..SetOptions::default()
    }
}

fn expect_version(version: u64) -> SetOptions {
    SetOptions {
        expected_version: Some(version),
        ..SetOptions::default()
    }
}

fn mismatch(key: &str, expected: u64, actual: Option<u64>) -> KvError {
    KvError::VersionMismatch {
        key: key.to_string(),
        expected,
        actual,
    }
}

fn read_value<C: Clock>(store: &KvStore<C>, key: &str) -> Option<Vec<u8>> {
    let entry = store.get(key).expect("non-empty key");
    entry.map(|found| found.value)
}

fn scan_keys(store: &KvStore<ManualClock>, prefix: &str, limit: Option<usize>) -> Vec<String> {
    let entries = store.scan_prefix(prefix, limit);
    entries.into_iter().map(|entry| entry.key).collect()
}

mod basic_operations {
    use super::*;

    #[test]
    fn write_returns_metadata_and_read_returns_full_entry() {
        let mut store = manual_store();
        let bytes = vec![0u8, 159, 146, 150];

        let metadata = store.set("blob", bytes.clone()).unwrap();
        let entry = store.get("blob").unwrap().expect("live entry");

        assert_eq!(metadata.version, 1);
        assert_eq!(metadata.expires_at_ms, None);
        assert_eq!(entry.key, "blob");
        assert_eq!(entry.value, bytes);
        assert_eq!(entry.version, 1);
        assert_eq!(entry.expires_at_ms, None);
    }

    #[test]
    fn missing_key_reads_as_absent() {
        let store = manual_store();

        let result = store.get("missing");

        assert_eq!(result.unwrap().map(|entry| entry.key), None);
    }

    #[test]
    fn overwrite_increments_version() {
        let mut store = manual_store();
        store.set("a", "one").unwrap();

        let second = store.set("a", "two").unwrap();
        let third = store.set("a", "three").unwrap();

        assert_eq!(second.version, 2);
        assert_eq!(third.version, 3);
        assert_eq!(read_value(&store, "a"), Some(b"three".to_vec()));
    }

    #[test]
    fn delete_reports_removal_and_recreation_restarts_version() {
        let mut store = manual_store();
        store.set("a", "one").unwrap();
        store.set("a", "two").unwrap();

        let first_delete = store.delete("a").unwrap();
        let second_delete = store.delete("a").unwrap();
        let recreated = store.set("a", "three").unwrap();

        assert!(first_delete);
        assert!(!second_delete);
        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn length_and_emptiness_follow_live_keys() {
        let mut store = manual_store();
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);

        store.set("a", "1").unwrap();
        store.set("b", "2").unwrap();
        store.set("a", "3").unwrap();
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        store.delete("a").unwrap();
        store.delete("b").unwrap();
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn empty_key_is_rejected_by_every_point_operation() {
        let mut store = manual_store();

        let read = store.get("").map(|_| ());
        let write = store.set("", "v").map(|_| ());
        let conditional_write = store.set_with("", "v", only_if_present()).map(|_| ());
        let delete = store.delete("").map(|_| ());
        let conditional_delete = store.delete_if_version("", 1).map(|_| ());

        let results = [read, write, conditional_write, delete, conditional_delete];
        for result in results {
            assert_eq!(result, Err(KvError::EmptyKey));
        }
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn entry_expires_exactly_at_its_deadline() {
        let mut store = manual_store();
        let metadata = store.set_with("a", "v", ttl(100)).unwrap();
        assert_eq!(metadata.expires_at_ms, Some(START_MS + 100));

        store.clock().advance(99);
        assert_eq!(read_value(&store, "a"), Some(b"v".to_vec()));
        assert_eq!(store.len(), 1);

        store.clock().advance(1);
        assert_eq!(read_value(&store, "a"), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(scan_keys(&store, "", None).is_empty());
        assert!(!store.delete("a").unwrap());
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = manual_store();

        let metadata = store.set_with("a", "v", ttl(0)).unwrap();

        assert_eq!(metadata.expires_at_ms, Some(START_MS));
        assert_eq!(read_value(&store, "a"), None);
        assert!(store.is_empty());
    }

    #[test]
    fn recreating_expired_key_restarts_version() {
        let mut store = manual_store();
        store.set("a", "one").unwrap();
        store.set_with("a", "two", ttl(10)).unwrap();
        store.clock().set(START_MS + 10);

        let recreated = store.set("a", "three").unwrap();

        assert_eq!(recreated.version, 1);
        assert_eq!(recreated.expires_at_ms, None);
    }

    #[test]
    fn overwrite_without_ttl_clears_expiration() {
        let mut store = manual_store();
        store.set_with("a", "one", ttl(10)).unwrap();

        store.set("a", "two").unwrap();
        store.clock().advance(1_000);

        assert_eq!(read_value(&store, "a"), Some(b"two".to_vec()));
    }

    #[test]
    fn deadline_and_clock_advance_saturate() {
        let mut store = manual_store();

        let metadata = store.set_with("a", "v", ttl(u64::MAX)).unwrap();
        store.clock().set(u64::MAX - 1);
        let before_overflow = read_value(&store, "a");
        store.clock().advance(10);

        assert_eq!(metadata.expires_at_ms, Some(u64::MAX));
        assert_eq!(before_overflow, Some(b"v".to_vec()));
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert_eq!(read_value(&store, "a"), None);
    }

    #[test]
    fn purge_removes_only_expired_entries_and_counts_them() {
        let mut store = manual_store();
        store.set_with("a", "v", ttl(5)).unwrap();
        store.set_with("b", "v", ttl(10)).unwrap();
        store.set_with("c", "v", ttl(11)).unwrap();
        store.set("d", "v").unwrap();
        store.clock().advance(10);

        let first_purge = store.purge_expired();
        let second_purge = store.purge_expired();

        assert_eq!(first_purge, 2);
        assert_eq!(second_purge, 0);
        assert_eq!(scan_keys(&store, "", None), ["c", "d"]);
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn only_if_absent_rejects_live_key_without_changes() {
        let mut store = manual_store();
        store.set("a", "old").unwrap();
        let before = store.get("a").unwrap();

        let result = store.set_with("a", "new", only_if_absent());

        let expected = KvError::KeyAlreadyExists {
            key: "a".to_string(),
        };
        assert_eq!(result.unwrap_err(), expected);
        assert_eq!(store.get("a").unwrap(), before);
    }

    #[test]
    fn only_if_present_rejects_absent_key_without_changes() {
        let mut store = manual_store();

        let result = store.set_with("a", "new", only_if_present());

        let expected = KvError::KeyNotFound {
            key: "a".to_string(),
        };
        assert_eq!(result.unwrap_err(), expected);
        assert!(store.is_empty());
    }

    #[test]
    fn expired_key_counts_as_absent_for_preconditions() {
        let mut store = manual_store();
        store.set_with("a", "old", ttl(0)).unwrap();

        let present = store.set_with("a", "new", only_if_present());
        let versioned = store.set_with("a", "new", expect_version(1));
        let absent = store.set_with("a", "new", only_if_absent());

        let not_found = KvError::KeyNotFound {
            key: "a".to_string(),
        };
        assert_eq!(present.unwrap_err(), not_found);
        assert_eq!(versioned.unwrap_err(), mismatch("a", 1, None));
        assert_eq!(absent.unwrap().version, 1);
    }

    #[test]
    fn expected_version_must_match_live_version() {
        let mut store = manual_store();
        store.set("a", "old").unwrap();
        let before = store.get("a").unwrap();

        let stale = store.set_with("a", "new", expect_version(7));
        let after_stale = store.get("a").unwrap();
        let absent = store.set_with("b", "new", expect_version(1));
        let matching = store.set_with("a", "new", expect_version(1));

        assert_eq!(stale.unwrap_err(), mismatch("a", 7, Some(1)));
        assert_eq!(after_stale, before);
        assert_eq!(absent.unwrap_err(), mismatch("b", 1, None));
        assert_eq!(matching.unwrap().version, 2);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn combined_preconditions_follow_precedence() {
        let mut store = manual_store();
        store.set("live", "v").unwrap();
        let all_preconditions = SetOptions {
            ttl_ms: Some(10),
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(9),
        };
        let cases = [
            ("", KvError::EmptyKey),
            (
                "live",
                KvError::KeyAlreadyExists {
                    key: "live".to_string(),
                },
            ),
            (
                "gone",
                KvError::KeyNotFound {
                    key: "gone".to_string(),
                },
            ),
        ];

        for (key, expected) in cases {
            let result = store.set_with(key, "new", all_preconditions.clone());

            assert_eq!(result.unwrap_err(), expected);
        }
        assert_eq!(read_value(&store, "live"), Some(b"v".to_vec()));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn satisfied_preconditions_apply_value_and_ttl() {
        let mut store = manual_store();
        store.set("a", "old").unwrap();
        let options = SetOptions {
            ttl_ms: Some(50),
            only_if_present: true,
            expected_version: Some(1),
            ..SetOptions::default()
        };

        let metadata = store.set_with("a", "new", options).unwrap();

        assert_eq!(metadata.version, 2);
        assert_eq!(metadata.expires_at_ms, Some(START_MS + 50));
        assert_eq!(read_value(&store, "a"), Some(b"new".to_vec()));
    }
}

mod conditional_delete {
    use super::*;

    #[test]
    fn matching_version_removes_key() {
        let mut store = manual_store();
        store.set("a", "v").unwrap();

        let result = store.delete_if_version("a", 1);

        assert_eq!(result, Ok(true));
        assert!(store.is_empty());
    }

    #[test]
    fn mismatched_version_keeps_key() {
        let mut store = manual_store();
        store.set("a", "v").unwrap();

        let result = store.delete_if_version("a", 2);

        assert_eq!(result, Err(mismatch("a", 2, Some(1))));
        assert_eq!(read_value(&store, "a"), Some(b"v".to_vec()));
    }

    #[test]
    fn absent_or_expired_key_is_a_mismatch() {
        let mut store = manual_store();
        store.set_with("expired", "v", ttl(0)).unwrap();

        for key in ["absent", "expired"] {
            let result = store.delete_if_version(key, 1);

            assert_eq!(result, Err(mismatch(key, 1, None)));
        }
    }
}

mod prefix_scan {
    use super::*;

    fn seeded_store() -> KvStore<ManualClock> {
        let mut store = manual_store();
        for key in ["user:2", "order:1", "user:10", "user:1", "userx"] {
            store.set(key, key).unwrap();
        }
        store
    }

    #[test]
    fn matches_prefix_in_lexicographical_order() {
        let store = seeded_store();
        let cases: [(&str, &[&str]); 3] = [
            ("", &["order:1", "user:1", "user:10", "user:2", "userx"]),
            ("user:", &["user:1", "user:10", "user:2"]),
            ("zzz", &[]),
        ];

        for (prefix, expected_keys) in cases {
            assert_eq!(scan_keys(&store, prefix, None), expected_keys);
        }
    }

    #[test]
    fn limit_caps_result_count() {
        let store = seeded_store();
        let cases: [(usize, &[&str]); 3] = [
            (0, &[]),
            (2, &["user:1", "user:10"]),
            (99, &["user:1", "user:10", "user:2"]),
        ];

        for (limit, expected_keys) in cases {
            assert_eq!(scan_keys(&store, "user:", Some(limit)), expected_keys);
        }
    }

    #[test]
    fn expired_entries_do_not_consume_the_limit() {
        let mut store = seeded_store();
        store.set_with("user:0", "v", ttl(0)).unwrap();

        let keys = scan_keys(&store, "user:", Some(2));

        assert_eq!(keys, ["user:1", "user:10"]);
    }

    #[test]
    fn merges_uncommitted_changes_without_duplicates() {
        let mut store = seeded_store();
        store.begin();
        store.delete("user:1").unwrap();
        store.set("user:2", "updated").unwrap();
        store.begin();
        store.set("user:3", "added").unwrap();

        let entries = store.scan_prefix("user:", None);
        let limited_keys = scan_keys(&store, "user:", Some(2));

        let summary: Vec<(&str, u64)> = entries
            .iter()
            .map(|entry| (entry.key.as_str(), entry.version))
            .collect();
        assert_eq!(summary, [("user:10", 1), ("user:2", 2), ("user:3", 1)]);
        assert_eq!(entries[1].value, b"updated");
        assert_eq!(limited_keys, ["user:10", "user:2"]);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_require_active_transaction() {
        let mut store = manual_store();

        let commit = store.commit();
        let rollback = store.rollback();

        assert_eq!(commit, Err(KvError::NoActiveTransaction));
        assert_eq!(rollback, Err(KvError::NoActiveTransaction));
        assert_eq!(store.transaction_depth(), 0);
    }

    #[test]
    fn writes_are_visible_and_full_commit_persists_them() {
        let mut store = manual_store();
        store.set("a", "base").unwrap();

        store.begin();
        store.set("a", "outer").unwrap();
        store.begin();
        store.set("b", "middle").unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 3);
        assert_eq!(read_value(&store, "a"), Some(b"outer".to_vec()));
        assert_eq!(read_value(&store, "b"), Some(b"middle".to_vec()));
        assert_eq!(store.len(), 2);

        store.set("c", "inner").unwrap();
        store.commit().unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(scan_keys(&store, "", None), ["a", "b", "c"]);
        assert_eq!(store.get("a").unwrap().unwrap().version, 2);
    }

    #[test]
    fn delete_shadows_outer_entries_until_rolled_back() {
        let mut store = manual_store();
        store.set("a", "base").unwrap();

        store.begin();
        let deleted = store.delete("a").unwrap();
        store.begin();
        assert!(deleted);
        assert_eq!(read_value(&store, "a"), None);
        assert!(!store.delete("a").unwrap());
        assert!(store.is_empty());

        store.rollback().unwrap();
        store.rollback().unwrap();
        assert_eq!(read_value(&store, "a"), Some(b"base".to_vec()));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn committed_delete_removes_entry_from_store() {
        let mut store = manual_store();
        store.set("a", "base").unwrap();

        store.begin();
        store.begin();
        store.delete_if_version("a", 1).unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(read_value(&store, "a"), None);
        assert!(store.is_empty());
    }

    #[test]
    fn recreating_deleted_key_in_transaction_restarts_version() {
        let mut store = manual_store();
        store.set("a", "one").unwrap();
        store.set("a", "two").unwrap();

        store.begin();
        store.delete("a").unwrap();
        let recreated = store.set("a", "three").unwrap();
        store.commit().unwrap();

        assert_eq!(recreated.version, 1);
        assert_eq!(store.get("a").unwrap().unwrap().version, 1);
    }

    #[test]
    fn outer_rollback_discards_committed_inner_changes() {
        let mut store = manual_store();
        store.set("a", "base").unwrap();

        store.begin();
        store.begin();
        store.set("a", "inner").unwrap();
        store.set("b", "inner").unwrap();
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(read_value(&store, "a"), Some(b"inner".to_vec()));
        store.rollback().unwrap();

        let restored = store.get("a").unwrap().unwrap();
        assert_eq!(restored.value, b"base");
        assert_eq!(restored.version, 1);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn inner_rollback_keeps_outer_changes_for_commit() {
        let mut store = manual_store();

        store.begin();
        store.set("a", "outer").unwrap();
        store.begin();
        store.set("a", "inner").unwrap();
        store.set("b", "inner").unwrap();
        store.rollback().unwrap();
        store.commit().unwrap();

        assert_eq!(read_value(&store, "a"), Some(b"outer".to_vec()));
        assert_eq!(store.get("a").unwrap().unwrap().version, 1);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn committed_entry_keeps_its_original_deadline() {
        let mut store = manual_store();
        store.begin();
        store.set_with("a", "v", ttl(10)).unwrap();
        store.clock().advance(5);

        store.commit().unwrap();
        let entry = store.get("a").unwrap().unwrap();
        store.clock().advance(5);

        assert_eq!(entry.expires_at_ms, Some(START_MS + 10));
        assert_eq!(read_value(&store, "a"), None);
    }

    #[test]
    fn purge_in_transaction_does_not_expose_shadowed_entry() {
        let mut store = manual_store();
        store.set("a", "base").unwrap();
        store.begin();
        store.set_with("a", "temporary", ttl(10)).unwrap();
        store.clock().advance(10);

        let purged = store.purge_expired();

        assert_eq!(purged, 1);
        assert_eq!(read_value(&store, "a"), None);
        store.commit().unwrap();
        assert_eq!(read_value(&store, "a"), None);
        assert!(store.is_empty());
    }

    #[test]
    fn purge_in_transaction_counts_expired_outer_entries() {
        let mut store = manual_store();
        store.set_with("a", "v", ttl(10)).unwrap();
        store.clock().advance(10);
        store.begin();

        let first_purge = store.purge_expired();
        let second_purge = store.purge_expired();
        store.rollback().unwrap();

        assert_eq!(first_purge, 1);
        assert_eq!(second_purge, 0);
        assert_eq!(read_value(&store, "a"), None);
        assert!(store.is_empty());
    }
}

mod system_clock {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn unix_now_ms() -> u64 {
        let elapsed = SystemTime::now().duration_since(UNIX_EPOCH).unwrap();
        elapsed.as_millis() as u64
    }

    #[test]
    fn reports_unix_epoch_milliseconds() {
        let before = unix_now_ms();
        let observed = SystemClock.now_ms();
        let after = unix_now_ms();

        assert!(before <= observed && observed <= after);
    }

    #[test]
    fn default_store_expires_relative_to_system_time() {
        let mut store = KvStore::new();
        let hour_ms = 3_600_000;
        let before = unix_now_ms();

        let metadata = store.set_with("a", "v", ttl(hour_ms)).unwrap();
        let after = unix_now_ms();

        let expires_at_ms = metadata.expires_at_ms.unwrap();
        assert!(before + hour_ms <= expires_at_ms && expires_at_ms <= after + hour_ms);
        assert_eq!(read_value(&store, "a"), Some(b"v".to_vec()));
    }
}

mod error_formatting {
    use super::*;

    #[test]
    fn messages_are_readable_and_carry_context() {
        let key = "session".to_string();
        let cases: [(KvError, &[&str]); 6] = [
            (KvError::EmptyKey, &[]),
            (KvError::NoActiveTransaction, &[]),
            (mismatch(&key, 41, Some(73)), &["session", "41", "73"]),
            (mismatch(&key, 41, None), &["session", "41"]),
            (
                KvError::KeyAlreadyExists { key: key.clone() },
                &["session"],
            ),
            (KvError::KeyNotFound { key: key.clone() }, &["session"]),
        ];

        for (error, fragments) in cases {
            let boxed: Box<dyn std::error::Error> = Box::new(error);
            let message = boxed.to_string();

            assert!(!message.is_empty());
            for fragment in fragments {
                assert!(message.contains(fragment), "{message:?} lacks {fragment}");
            }
        }
    }
}
