use p2_kv_store::{Entry, KvStore, ManualClock, StoreError, WriteMetadata, WriteOptions};

mod entries {
    use super::*;

    #[test]
    fn writes_reads_and_deletes_byte_values() {
        let mut store = KvStore::new();
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("键"), Ok(None));
        assert_eq!(store.delete("键"), Ok(false));

        assert_eq!(
            store.set("键", [0, 255, 128]),
            Ok(WriteMetadata {
                version: 1,
                expires_at_ms: None,
            })
        );
        assert_eq!(
            store.get("键"),
            Ok(Some(Entry {
                key: "键".into(),
                value: vec![0, 255, 128],
                version: 1,
                expires_at_ms: None,
            }))
        );
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        assert_eq!(store.set("键", []).unwrap().version, 2);
        assert!(store.get("键").unwrap().unwrap().value.is_empty());
        assert_eq!(store.len(), 1);

        assert_eq!(store.delete("键"), Ok(true));
        assert_eq!(store.delete("键"), Ok(false));
        assert!(store.is_empty());
        assert_eq!(store.set("键", [7]).unwrap().version, 1);
    }

    #[test]
    fn rejects_empty_keys_before_other_checks() {
        let mut store = KvStore::new();
        let options = WriteOptions {
            ttl_ms: Some(0),
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(2),
        };

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(store.set("", [1]), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set_with_options("", [1], options),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expires_at_the_boundary_and_restarts_the_version() {
        let clock = ManualClock::new(20);
        let mut store = KvStore::with_clock(clock.clone());
        let ttl = WriteOptions {
            ttl_ms: Some(10),
            ..WriteOptions::default()
        };

        let created = store.set_with_options("key", [1], ttl).unwrap();
        assert_eq!(
            created,
            WriteMetadata {
                version: 1,
                expires_at_ms: Some(30),
            }
        );
        assert_eq!(store.set_with_options("key", [2], ttl).unwrap().version, 2);

        assert_eq!(clock.advance(9), 29);
        let read_only = &store;
        assert_eq!(read_only.now_ms(), 29);
        assert_eq!(read_only.get("key").unwrap().unwrap().value, vec![2]);
        assert_eq!(read_only.len(), 1);

        assert_eq!(clock.advance(1), 30);
        assert_eq!(read_only.get("key"), Ok(None));
        assert!(read_only.is_empty());
        assert_eq!(store.delete("key"), Ok(false));

        assert_eq!(
            store.set("key", [3]),
            Ok(WriteMetadata {
                version: 1,
                expires_at_ms: None,
            })
        );
        clock.set(u64::MAX);
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![3]);
    }

    #[test]
    fn handles_zero_ttl_and_saturates_time_and_expiration() {
        let clock = ManualClock::new(u64::MAX - 4);
        let mut store = KvStore::with_clock(clock.clone());
        let immediate = WriteOptions {
            ttl_ms: Some(0),
            ..WriteOptions::default()
        };
        let overflowing = WriteOptions {
            ttl_ms: Some(10),
            ..WriteOptions::default()
        };

        assert_eq!(
            store
                .set_with_options("zero", [0], immediate)
                .unwrap()
                .expires_at_ms,
            Some(u64::MAX - 4)
        );
        assert_eq!(store.get("zero"), Ok(None));
        assert_eq!(
            store
                .set_with_options("overflow", [1], overflowing)
                .unwrap()
                .expires_at_ms,
            Some(u64::MAX)
        );
        assert_eq!(store.len(), 1);

        assert_eq!(clock.advance(8), u64::MAX);
        assert_eq!(clock.advance(1), u64::MAX);
        assert!(store.is_empty());
        assert_eq!(store.cleanup_expired(), 2);
        assert_eq!(store.cleanup_expired(), 0);

        clock.set(0);
        assert!(store.is_empty());
    }

    #[test]
    fn clears_expiration_on_default_overwrite() {
        let clock = ManualClock::new(100);
        let mut store = KvStore::with_clock(clock.clone());
        let ttl = WriteOptions {
            ttl_ms: Some(1),
            ..WriteOptions::default()
        };
        store.set_with_options("key", [1], ttl).unwrap();

        assert_eq!(
            store.set("key", [2]),
            Ok(WriteMetadata {
                version: 2,
                expires_at_ms: None,
            })
        );

        clock.advance(1);
        assert_eq!(store.cleanup_expired(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![2]);
    }

    #[test]
    fn cleans_only_the_innermost_scope_and_keeps_expired_writes_shadowing() {
        let clock = ManualClock::new(100);
        let mut store = KvStore::with_clock(clock.clone());
        let ttl = WriteOptions {
            ttl_ms: Some(2),
            ..WriteOptions::default()
        };
        store.set("shadowed", [0]).unwrap();
        store.set_with_options("base-expired", [1], ttl).unwrap();
        store.set("deleted", [0]).unwrap();
        store.set("live", [0]).unwrap();

        store.begin();
        store.set("shadowed", [1]).unwrap();
        store.set_with_options("outer-expired", [1], ttl).unwrap();
        store.begin();
        store.set_with_options("shadowed", [2], ttl).unwrap();
        store.delete("deleted").unwrap();
        clock.advance(2);

        assert_eq!(store.len(), 1);
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.cleanup_expired(), 0);
        clock.set(101);
        assert_eq!(store.get("shadowed"), Ok(None));
        assert_eq!(store.len(), 3);

        store.commit().unwrap();
        assert_eq!(store.get("shadowed"), Ok(None));
        clock.advance(1);
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.cleanup_expired(), 0);

        store.rollback().unwrap();
        assert_eq!(store.get("shadowed").unwrap().unwrap().value, vec![0]);
        assert_eq!(store.get("deleted").unwrap().unwrap().value, vec![0]);
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.cleanup_expired(), 0);
    }

    #[test]
    fn commits_cleanup_as_a_deletion_at_the_outermost_scope() {
        let clock = ManualClock::new(100);
        let mut store = KvStore::with_clock(clock.clone());
        store.set("key", [1]).unwrap();
        store.begin();
        store
            .set_with_options(
                "key",
                [2],
                WriteOptions {
                    ttl_ms: Some(0),
                    ..WriteOptions::default()
                },
            )
            .unwrap();

        assert_eq!(store.cleanup_expired(), 1);
        store.commit().unwrap();
        clock.set(99);
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.cleanup_expired(), 0);
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn enforces_absence_and_presence_against_live_state() {
        let clock = ManualClock::new(20);
        let mut store = KvStore::with_clock(clock.clone());
        let absent = WriteOptions {
            only_if_absent: true,
            ttl_ms: Some(5),
            ..WriteOptions::default()
        };
        let present = WriteOptions {
            only_if_present: true,
            expected_version: Some(1),
            ttl_ms: Some(2),
            ..WriteOptions::default()
        };
        let already_exists = StoreError::KeyAlreadyExists { key: "key".into() };
        let not_found = StoreError::KeyNotFound { key: "key".into() };

        assert_eq!(
            store.set_with_options("key", [0], present),
            Err(not_found.clone())
        );
        assert_eq!(
            store.set_with_options("key", [1], absent).unwrap().version,
            1
        );

        let original = store.get("key").unwrap();
        assert_eq!(
            store.set_with_options("key", [0], absent),
            Err(already_exists)
        );
        assert_eq!(store.get("key").unwrap(), original);
        assert_eq!(
            store.set_with_options("key", [2], present),
            Ok(WriteMetadata {
                version: 2,
                expires_at_ms: Some(22),
            })
        );

        clock.advance(2);
        assert_eq!(store.set_with_options("key", [0], present), Err(not_found));
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(
            store.set_with_options("key", [3], absent).unwrap().version,
            1
        );
    }

    #[test]
    fn checks_combined_preconditions_in_order_without_mutating_on_failure() {
        let clock = ManualClock::new(20);
        let mut store = KvStore::with_clock(clock.clone());
        let versioned = WriteOptions {
            ttl_ms: Some(1),
            expected_version: Some(1),
            ..WriteOptions::default()
        };
        let require_absent = WriteOptions {
            only_if_absent: true,
            ..versioned
        };
        let require_both = WriteOptions {
            only_if_present: true,
            ..require_absent
        };
        let absent_mismatch = StoreError::VersionMismatch {
            key: "key".into(),
            expected: 1,
            actual: None,
        };

        assert_eq!(
            store.set_with_options("key", [0], require_both),
            Err(StoreError::KeyNotFound { key: "key".into() })
        );
        assert_eq!(
            store.set_with_options("key", [0], require_absent),
            Err(absent_mismatch.clone())
        );
        assert_eq!(
            store.set_with_options("key", [0], versioned),
            Err(absent_mismatch.clone())
        );
        assert!(store.is_empty());

        store.set("key", [1]).unwrap();
        store.set_with_options("key", [2], versioned).unwrap();
        let before = store.get("key").unwrap();

        assert_eq!(
            store.set_with_options("key", [0], require_both),
            Err(StoreError::KeyAlreadyExists { key: "key".into() })
        );
        assert_eq!(
            store.set_with_options("key", [0], versioned),
            Err(StoreError::VersionMismatch {
                key: "key".into(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert_eq!(store.get("key").unwrap(), before);

        clock.advance(1);
        assert_eq!(
            store.set_with_options("key", [0], versioned),
            Err(absent_mismatch)
        );
        assert_eq!(store.get("key"), Ok(None));
        clock.set(20);
        assert_eq!(store.get("key").unwrap(), before);
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn checks_matching_mismatched_absent_and_expired_versions() {
        let clock = ManualClock::new(10);
        let mut store = KvStore::with_clock(clock.clone());
        let absent = StoreError::VersionMismatch {
            key: "key".into(),
            expected: 1,
            actual: None,
        };
        assert_eq!(store.delete_if_version("key", 1), Err(absent.clone()));

        store.set("key", [1]).unwrap();
        store
            .set_with_options(
                "key",
                [2],
                WriteOptions {
                    ttl_ms: Some(1),
                    ..WriteOptions::default()
                },
            )
            .unwrap();

        assert_eq!(
            store.delete_if_version("key", 1),
            Err(StoreError::VersionMismatch {
                key: "key".into(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![2]);

        clock.advance(1);
        assert_eq!(
            store.delete_if_version("key", 2),
            Err(StoreError::VersionMismatch {
                key: "key".into(),
                expected: 2,
                actual: None,
            })
        );
        assert_eq!(store.delete("key"), Ok(false));

        assert_eq!(store.set("key", [3]).unwrap().version, 1);
        assert_eq!(store.delete_if_version("key", 1), Ok(true));
        assert_eq!(store.delete_if_version("key", 1), Err(absent));
        assert!(store.is_empty());
    }
}

mod prefix_scans {
    use super::*;

    #[test]
    fn orders_and_limits_the_current_view_without_duplicates() {
        let clock = ManualClock::new(5);
        let mut store = KvStore::with_clock(clock.clone());
        for key in [
            "z", "pre/é", "pre/雪", "pre/b", "pre/a", "pre", "puzzle", "á",
        ] {
            store.set(key, [1]).unwrap();
        }

        store.begin();
        store.delete("pre/a").unwrap();
        store.set("pre/b", [2]).unwrap();
        store.set("pre/0", [3]).unwrap();
        store.begin();
        store.set("pre/b", [4]).unwrap();
        store.set("pre/é", [5]).unwrap();
        store
            .set_with_options(
                "pre/雪",
                [6],
                WriteOptions {
                    ttl_ms: Some(1),
                    ..WriteOptions::default()
                },
            )
            .unwrap();
        clock.advance(1);

        let prefix = store.scan_prefix("pre", None);
        let keys: Vec<_> = prefix.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, ["pre", "pre/0", "pre/b", "pre/é"]);
        assert_eq!(prefix[2].value, vec![4]);
        assert_eq!(prefix[2].version, 3);
        assert_eq!(store.scan_prefix("pre", Some(2)), prefix[..2]);
        assert_eq!(store.scan_prefix("pre", Some(20)), prefix);
        assert!(store.scan_prefix("", Some(0)).is_empty());
        assert!(store.scan_prefix("missing", None).is_empty());

        let all = store.scan_prefix("", None);
        let keys: Vec<_> = all.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, ["pre", "pre/0", "pre/b", "pre/é", "puzzle", "z", "á"]);
        assert_eq!(store.len(), all.len());
    }
}

mod transactions {
    use super::*;

    #[test]
    fn reads_its_writes_and_rolls_back_only_the_active_transaction() {
        let mut store = KvStore::new();
        store.set("key", [0]).unwrap();

        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.set("key", [1]).unwrap().version, 2);
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![1]);

        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("key").unwrap().unwrap().version, 2);
        assert_eq!(store.delete_if_version("key", 2), Ok(true));
        assert_eq!(store.get("key"), Ok(None));
        assert!(store.is_empty());

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![1]);

        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().version, 2);
        assert_eq!(store.get("key").unwrap().unwrap().value, vec![1]);
    }

    #[test]
    fn discards_committed_inner_changes_when_the_outer_transaction_rolls_back() {
        let mut store = KvStore::new();
        store.set("deleted", [0]).unwrap();
        store.set("updated", [0]).unwrap();

        store.begin();
        store.delete("deleted").unwrap();
        store.begin();
        store.set("updated", [1]).unwrap();
        assert_eq!(store.get("deleted"), Ok(None));
        store.begin();
        assert_eq!(store.transaction_depth(), 3);
        assert_eq!(store.get("updated").unwrap().unwrap().value, vec![1]);

        store.set("new", [2]).unwrap();
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("new").unwrap().unwrap().value, vec![2]);
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("deleted"), Ok(None));
        assert_eq!(store.get("updated").unwrap().unwrap().version, 2);

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("new"), Ok(None));
        assert_eq!(store.get("deleted").unwrap().unwrap().value, vec![0]);
        let updated = store.get("updated").unwrap().unwrap();
        assert_eq!(updated.value, vec![0]);
        assert_eq!(updated.version, 1);
    }

    #[test]
    fn commits_three_levels_of_writes_and_deletes() {
        let mut store = KvStore::new();
        store.set("delete", [0]).unwrap();
        store.set("recreate", [0]).unwrap();

        store.begin();
        store.set("write", [1]).unwrap();
        store.delete("recreate").unwrap();
        store.begin();
        store.delete("delete").unwrap();
        assert_eq!(store.set("write", [2]).unwrap().version, 2);
        store.begin();
        assert_eq!(store.set("write", [3]).unwrap().version, 3);
        assert_eq!(
            store
                .set_with_options(
                    "recreate",
                    [3],
                    WriteOptions {
                        only_if_absent: true,
                        ..WriteOptions::default()
                    },
                )
                .unwrap()
                .version,
            1
        );

        for depth in (0..3).rev() {
            store.commit().unwrap();
            assert_eq!(store.transaction_depth(), depth);
            assert_eq!(store.get("delete"), Ok(None));
            assert_eq!(store.len(), 2);
        }

        let written = store.get("write").unwrap().unwrap();
        assert_eq!(written.value, vec![3]);
        assert_eq!(written.version, 3);
        assert_eq!(store.get("recreate").unwrap().unwrap().value, vec![3]);
    }

    #[test]
    fn nests_beyond_three_levels() {
        let mut store = KvStore::new();
        store.set("key", [0]).unwrap();

        for depth in 1..=128 {
            store.begin();
            assert_eq!(
                store.set("key", [depth]).unwrap().version,
                u64::from(depth) + 1
            );
        }

        assert_eq!(store.transaction_depth(), 128);
        for depth in (0..128).rev() {
            store.rollback().unwrap();
            assert_eq!(store.get("key").unwrap().unwrap().value, vec![depth]);
        }
        assert_eq!(store.transaction_depth(), 0);
    }

    #[test]
    fn rejects_commit_and_rollback_at_depth_zero() {
        let mut store = KvStore::new();
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.transaction_depth(), 0);
    }
}

mod system_clock_and_errors {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn reads_unix_epoch_milliseconds_from_the_system_clock() {
        let store = KvStore::new();

        let before = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_millis();
        let observed = u128::from(store.now_ms());
        let after = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_millis();

        assert!((before..=after).contains(&observed));
    }

    #[test]
    fn formats_each_structured_error_for_humans() {
        let cases = [
            (StoreError::EmptyKey, "key must not be empty"),
            (StoreError::NoActiveTransaction, "no active transaction"),
            (
                StoreError::KeyAlreadyExists { key: "x".into() },
                "key \"x\" already exists",
            ),
            (
                StoreError::KeyNotFound { key: "x".into() },
                "key \"x\" not found",
            ),
            (
                StoreError::VersionMismatch {
                    key: "x".into(),
                    expected: 3,
                    actual: Some(2),
                },
                "version mismatch for key \"x\": expected 3, found 2",
            ),
            (
                StoreError::VersionMismatch {
                    key: "x".into(),
                    expected: 3,
                    actual: None,
                },
                "version mismatch for key \"x\": expected 3, key has no live version",
            ),
        ];

        for (error, expected) in cases {
            let error: &dyn std::error::Error = &error;
            assert_eq!(error.to_string(), expected);
        }
    }
}
