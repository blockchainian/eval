use std::error::Error;

use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

fn create_store(initial_ms: u64) -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(initial_ms))
}

mod basic_operations {
    use super::*;

    #[test]
    fn set_and_get_entry() {
        let mut store = create_store(1_000);

        let absent = store.get("missing").unwrap();
        assert_eq!(absent, None);

        let meta = store
            .set("alpha", b"hello".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None,
            }
        );

        let entry = store.get("alpha").unwrap();
        assert_eq!(
            entry,
            Some(Entry {
                key: "alpha".to_string(),
                value: b"hello".to_vec(),
                meta,
            })
        );
    }

    #[test]
    fn overwrite_increments_version() {
        let mut store = create_store(1_000);

        let meta_v1 = store
            .set("counter", b"one".to_vec(), SetOptions::default())
            .unwrap();
        let meta_v2 = store
            .set("counter", b"two".to_vec(), SetOptions::default())
            .unwrap();
        let meta_v3 = store
            .set("counter", b"three".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(meta_v1.version, 1);
        assert_eq!(meta_v2.version, 2);
        assert_eq!(meta_v3.version, 3);

        let entry = store.get("counter").unwrap().unwrap();
        assert_eq!(entry.value, b"three");
        assert_eq!(entry.meta.version, 3);
    }

    #[test]
    fn delete_live_and_absent_keys() {
        let mut store = create_store(1_000);

        assert_eq!(store.delete("ghost").unwrap(), false);

        store
            .set("session", b"v1".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("session", b"v2".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(store.delete("session").unwrap(), true);
        assert_eq!(store.get("session").unwrap(), None);
        assert_eq!(store.delete("session").unwrap(), false);

        let recreated_meta = store
            .set("session", b"fresh".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(recreated_meta.version, 1);
    }

    #[test]
    fn len_and_is_empty_track_live_entries() {
        let mut store = create_store(1_000);

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());

        store
            .set("k1", b"a".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("k2", b"b".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        store
            .set("k1", b"a2".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(store.len(), 2);

        store.delete("k1").unwrap();
        assert_eq!(store.len(), 1);

        store.delete("k2").unwrap();
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn clock_accessor_exposes_injected_clock() {
        let store = create_store(2_500);

        assert_eq!(store.clock().now_ms(), 2_500);
        store.clock().advance(250);
        assert_eq!(store.clock().now_ms(), 2_750);
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn empty_key_is_rejected_by_point_operations() {
        let mut store = create_store(1_000);

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set("", b"val".to_vec(), SetOptions::default()),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(
            store.set(
                "",
                b"val".to_vec(),
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(1),
                    ..SetOptions::default()
                },
            ),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    }
}

mod ttl_expiration {
    use super::*;

    #[test]
    fn entry_is_visible_before_expiry_and_hidden_at_boundary() {
        let mut store = create_store(1_000);

        let meta = store
            .set(
                "ephemeral",
                b"temp".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        assert_eq!(meta.expires_at_ms, Some(1_100));

        // Still live one millisecond before expiration.
        store.clock().set(1_099);
        assert!(store.get("ephemeral").unwrap().is_some());
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        // Expired at exact boundary (now_ms == expires_at_ms).
        store.clock().set(1_100);
        assert_eq!(store.get("ephemeral").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("ephemeral").unwrap(), false);
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = create_store(500);

        let meta = store
            .set(
                "instant",
                b"gone".to_vec(),
                SetOptions {
                    ttl_ms: Some(0),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        assert_eq!(meta.expires_at_ms, Some(500));
        assert_eq!(store.get("instant").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn recreating_expired_key_resets_version_to_one() {
        let mut store = create_store(1_000);

        store
            .set("token", b"v1".to_vec(), SetOptions::default())
            .unwrap();
        let meta_v2 = store
            .set(
                "token",
                b"v2".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        assert_eq!(meta_v2.version, 2);

        store.clock().advance(50);
        assert_eq!(store.get("token").unwrap(), None);

        let recreated_meta = store
            .set("token", b"v3".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(recreated_meta.version, 1);
        assert_eq!(recreated_meta.expires_at_ms, None);
    }

    #[test]
    fn purge_expired_at_base_layer() {
        let mut store = create_store(1_000);

        store
            .set(
                "short_a",
                b"1".to_vec(),
                SetOptions {
                    ttl_ms: Some(50),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        store
            .set(
                "short_b",
                b"2".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        store
            .set("forever", b"3".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(store.purge_expired(), 0);

        store.clock().advance(100);
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);

        assert_eq!(store.len(), 1);
        assert_eq!(store.get("forever").unwrap().unwrap().value, b"3");
    }

    #[test]
    fn purge_expired_inside_transaction_only_purges_innermost_layer() {
        let mut store = create_store(1_000);

        store
            .set(
                "base_exp",
                b"b".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..SetOptions::default()
                },
            )
            .unwrap();

        store.begin();
        store
            .set(
                "outer_exp",
                b"o".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..SetOptions::default()
                },
            )
            .unwrap();

        store.begin();
        store
            .set(
                "inner_exp",
                b"i".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        store
            .set("inner_live", b"live".to_vec(), SetOptions::default())
            .unwrap();

        store.clock().advance(20);

        // Purging at depth 2 removes only the innermost layer's expired entry.
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.get("inner_live").unwrap().unwrap().value, b"live");

        // Rolling back to depth 1 leaves outer_exp to be purged at depth 1.
        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);

        // Rolling back to base leaves base_exp to be purged at depth 0.
        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn manual_clock_set_and_advance_saturate() {
        let mut store = create_store(u64::MAX - 5);

        let meta = store
            .set(
                "max_ttl",
                b"val".to_vec(),
                SetOptions {
                    ttl_ms: Some(100),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));

        store.clock().advance(50);
        assert_eq!(store.clock().now_ms(), u64::MAX);

        store.clock().set(42);
        assert_eq!(store.clock().now_ms(), 42);
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn only_if_absent_on_absent_live_and_expired_keys() {
        let mut store = create_store(1_000);
        let opts = SetOptions {
            only_if_absent: true,
            ttl_ms: Some(50),
            ..SetOptions::default()
        };

        let meta = store.set("lock", b"owner1".to_vec(), opts.clone()).unwrap();
        assert_eq!(meta.version, 1);

        let conflict = store.set("lock", b"owner2".to_vec(), opts.clone());
        assert_eq!(
            conflict,
            Err(StoreError::KeyAlreadyExists {
                key: "lock".to_string(),
            })
        );

        // Failed set must not mutate existing value or version.
        let unchanged = store.get("lock").unwrap().unwrap();
        assert_eq!(unchanged.value, b"owner1");
        assert_eq!(unchanged.meta.version, 1);

        // After expiry, only_if_absent succeeds and resets version to 1.
        store.clock().advance(50);
        let reacquired = store.set("lock", b"owner2".to_vec(), opts).unwrap();
        assert_eq!(reacquired.version, 1);
        assert_eq!(store.get("lock").unwrap().unwrap().value, b"owner2");
    }

    #[test]
    fn only_if_present_on_absent_live_and_expired_keys() {
        let mut store = create_store(1_000);
        let present_opts = SetOptions {
            only_if_present: true,
            ..SetOptions::default()
        };

        let missing_err = store.set("cfg", b"v1".to_vec(), present_opts.clone());
        assert_eq!(
            missing_err,
            Err(StoreError::KeyNotFound {
                key: "cfg".to_string(),
            })
        );
        assert!(store.is_empty());

        store
            .set(
                "cfg",
                b"v1".to_vec(),
                SetOptions {
                    ttl_ms: Some(30),
                    ..SetOptions::default()
                },
            )
            .unwrap();

        let updated = store
            .set(
                "cfg",
                b"v2".to_vec(),
                SetOptions {
                    only_if_present: true,
                    ttl_ms: Some(30),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        assert_eq!(updated.version, 2);

        store.clock().advance(30);
        let expired_err = store.set("cfg", b"v3".to_vec(), present_opts);
        assert_eq!(
            expired_err,
            Err(StoreError::KeyNotFound {
                key: "cfg".to_string(),
            })
        );
        assert_eq!(store.get("cfg").unwrap(), None);
    }

    #[test]
    fn expected_version_on_absent_live_and_expired_keys() {
        let mut store = create_store(1_000);

        let absent_err = store.set(
            "doc",
            b"v1".to_vec(),
            SetOptions {
                expected_version: Some(1),
                ..SetOptions::default()
            },
        );
        assert_eq!(
            absent_err,
            Err(StoreError::VersionMismatch {
                key: "doc".to_string(),
                expected: 1,
                actual: None,
            })
        );
        assert!(store.is_empty());

        store
            .set(
                "doc",
                b"v1".to_vec(),
                SetOptions {
                    ttl_ms: Some(40),
                    ..SetOptions::default()
                },
            )
            .unwrap();

        let wrong_version_err = store.set(
            "doc",
            b"bad".to_vec(),
            SetOptions {
                expected_version: Some(2),
                ..SetOptions::default()
            },
        );
        assert_eq!(
            wrong_version_err,
            Err(StoreError::VersionMismatch {
                key: "doc".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("doc").unwrap().unwrap().value, b"v1");

        let matched = store
            .set(
                "doc",
                b"v2".to_vec(),
                SetOptions {
                    expected_version: Some(1),
                    ttl_ms: Some(40),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        assert_eq!(matched.version, 2);

        store.clock().advance(40);
        let expired_err = store.set(
            "doc",
            b"v3".to_vec(),
            SetOptions {
                expected_version: Some(2),
                ..SetOptions::default()
            },
        );
        assert_eq!(
            expired_err,
            Err(StoreError::VersionMismatch {
                key: "doc".to_string(),
                expected: 2,
                actual: None,
            })
        );
    }

    #[test]
    fn combined_set_options_respect_validation_order() {
        let mut store = create_store(1_000);

        let both_flags = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            ..SetOptions::default()
        };

        // Absent key passes only_if_absent and fails only_if_present.
        assert_eq!(
            store.set("k", b"a".to_vec(), both_flags.clone()),
            Err(StoreError::KeyNotFound {
                key: "k".to_string(),
            })
        );

        // only_if_present is checked before expected_version on an absent key.
        assert_eq!(
            store.set(
                "k",
                b"a".to_vec(),
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(9),
                    ..SetOptions::default()
                },
            ),
            Err(StoreError::KeyNotFound {
                key: "k".to_string(),
            })
        );

        store
            .set("k", b"v1".to_vec(), SetOptions::default())
            .unwrap();

        // Live key fails only_if_absent before only_if_present.
        assert_eq!(
            store.set("k", b"b".to_vec(), both_flags),
            Err(StoreError::KeyAlreadyExists {
                key: "k".to_string(),
            })
        );

        // Combined only_if_present + matching expected_version succeeds.
        let updated = store
            .set(
                "k",
                b"v2".to_vec(),
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(1),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        assert_eq!(updated.version, 2);

        // Stale expected_version fails without mutating the store.
        assert_eq!(
            store.set(
                "k",
                b"stale".to_vec(),
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(1),
                    ..SetOptions::default()
                },
            ),
            Err(StoreError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v2");
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn delete_if_version_handles_absent_mismatch_match_and_expired() {
        let mut store = create_store(1_000);

        assert_eq!(
            store.delete_if_version("item", 1),
            Err(StoreError::VersionMismatch {
                key: "item".to_string(),
                expected: 1,
                actual: None,
            })
        );

        store
            .set("item", b"v1".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(
            store.delete_if_version("item", 2),
            Err(StoreError::VersionMismatch {
                key: "item".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert!(store.get("item").unwrap().is_some());

        assert_eq!(store.delete_if_version("item", 1), Ok(true));
        assert_eq!(store.get("item").unwrap(), None);

        store
            .set(
                "temp",
                b"exp".to_vec(),
                SetOptions {
                    ttl_ms: Some(25),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        store.clock().advance(25);

        assert_eq!(
            store.delete_if_version("temp", 1),
            Err(StoreError::VersionMismatch {
                key: "temp".to_string(),
                expected: 1,
                actual: None,
            })
        );
    }
}

mod prefix_scan {
    use super::*;

    #[test]
    fn scan_prefix_returns_lexicographically_ordered_entries() {
        let mut store = create_store(1_000);

        for key in ["user:2", "order:1", "user:10", "user:1", "alpha"] {
            store
                .set(key, key.as_bytes().to_vec(), SetOptions::default())
                .unwrap();
        }

        let all_keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(
            all_keys,
            vec!["alpha", "order:1", "user:1", "user:10", "user:2"]
        );

        let user_keys: Vec<String> = store
            .scan_prefix("user:", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(user_keys, vec!["user:1", "user:10", "user:2"]);

        assert!(store.scan_prefix("missing:", None).is_empty());
    }

    #[test]
    fn scan_prefix_respects_limit() {
        let mut store = create_store(1_000);

        for key in ["p:c", "p:a", "p:b"] {
            store
                .set(key, b"v".to_vec(), SetOptions::default())
                .unwrap();
        }

        assert!(store.scan_prefix("p:", Some(0)).is_empty());

        let first_two: Vec<String> = store
            .scan_prefix("p:", Some(2))
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(first_two, vec!["p:a", "p:b"]);

        let capped_above_len = store.scan_prefix("p:", Some(10));
        assert_eq!(capped_above_len.len(), 3);
    }

    #[test]
    fn scan_prefix_excludes_expired_and_reflects_transaction_overlay() {
        let mut store = create_store(1_000);

        store
            .set(
                "item:expired",
                b"old".to_vec(),
                SetOptions {
                    ttl_ms: Some(10),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        store
            .set("item:delete_me", b"base".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("item:update_me", b"v1".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("item:keep", b"stay".to_vec(), SetOptions::default())
            .unwrap();

        store.clock().advance(10);

        store.begin();
        store.delete("item:delete_me").unwrap();
        store
            .set("item:update_me", b"v2".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("item:added", b"new".to_vec(), SetOptions::default())
            .unwrap();

        let scanned: Vec<(String, Vec<u8>)> = store
            .scan_prefix("item:", None)
            .into_iter()
            .map(|entry| (entry.key, entry.value))
            .collect();

        assert_eq!(
            scanned,
            vec![
                ("item:added".to_string(), b"new".to_vec()),
                ("item:keep".to_string(), b"stay".to_vec()),
                ("item:update_me".to_string(), b"v2".to_vec()),
            ]
        );
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_without_active_transaction_fail() {
        let mut store = create_store(1_000);

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn single_transaction_read_your_writes_shadowing_deletes_and_commit() {
        let mut store = create_store(1_000);

        store
            .set("base_a", b"1".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("base_b", b"2".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        assert_eq!(store.tx_depth(), 1);

        store
            .set("base_a", b"1-updated".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(store.delete("base_b").unwrap(), true);
        assert_eq!(store.delete("base_b").unwrap(), false);
        store
            .set("tx_c", b"3".to_vec(), SetOptions::default())
            .unwrap();

        assert_eq!(store.get("base_a").unwrap().unwrap().value, b"1-updated");
        assert_eq!(store.get("base_a").unwrap().unwrap().meta.version, 2);
        assert_eq!(store.get("base_b").unwrap(), None);
        assert_eq!(store.get("tx_c").unwrap().unwrap().value, b"3");
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);

        assert_eq!(store.get("base_a").unwrap().unwrap().value, b"1-updated");
        assert_eq!(store.get("base_b").unwrap(), None);
        assert_eq!(store.get("tx_c").unwrap().unwrap().value, b"3");
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn single_transaction_rollback_restores_base_state() {
        let mut store = create_store(1_000);

        store
            .set("keep", b"orig".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store.delete("keep").unwrap();
        store
            .set("temp", b"ephemeral".to_vec(), SetOptions::default())
            .unwrap();
        assert_eq!(store.len(), 1);

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.len(), 1);
        assert_eq!(store.get("keep").unwrap().unwrap().value, b"orig");
        assert_eq!(store.get("temp").unwrap(), None);
    }

    #[test]
    fn nested_tx_inner_commit_and_outer_rollback() {
        let mut store = create_store(1_000);

        store
            .set("k", b"base".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        assert_eq!(store.tx_depth(), 1);

        store.begin();
        assert_eq!(store.tx_depth(), 2);
        store
            .set("k", b"inner".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("added", b"yes".to_vec(), SetOptions::default())
            .unwrap();

        // Inner commit merges into outer transaction only.
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"inner");
        assert_eq!(store.get("added").unwrap().unwrap().value, b"yes");

        // Outer rollback discards everything, including inner's committed writes.
        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("added").unwrap(), None);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn nested_tx_inner_rollback_and_outer_commit() {
        let mut store = create_store(1_000);

        store
            .set("a", b"base_a".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("b", b"base_b".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("a", b"outer_a".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        store
            .set("a", b"inner_a".to_vec(), SetOptions::default())
            .unwrap();
        store.delete("b").unwrap();
        store
            .set("c", b"inner_c".to_vec(), SetOptions::default())
            .unwrap();

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"outer_a");
        assert_eq!(store.get("b").unwrap().unwrap().value, b"base_b");
        assert_eq!(store.get("c").unwrap(), None);

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"outer_a");
        assert_eq!(store.get("b").unwrap().unwrap().value, b"base_b");
        assert_eq!(store.get("c").unwrap(), None);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn three_level_nested_transaction_full_commit() {
        let mut store = create_store(1_000);

        store
            .set("base_removed", b"old".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("shared", b"v1".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        assert_eq!(store.tx_depth(), 1);
        store
            .set("l1_only", b"one".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("shared", b"v2".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        assert_eq!(store.tx_depth(), 2);
        store.delete("base_removed").unwrap();
        store
            .set("l2_only", b"two".to_vec(), SetOptions::default())
            .unwrap();

        store.begin();
        assert_eq!(store.tx_depth(), 3);
        store
            .set("shared", b"v3".to_vec(), SetOptions::default())
            .unwrap();
        store
            .set("l3_only", b"three".to_vec(), SetOptions::default())
            .unwrap();

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 2);
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 1);
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);

        assert_eq!(store.get("base_removed").unwrap(), None);
        assert_eq!(store.get("l1_only").unwrap().unwrap().value, b"one");
        assert_eq!(store.get("l2_only").unwrap().unwrap().value, b"two");
        assert_eq!(store.get("l3_only").unwrap().unwrap().value, b"three");

        let shared = store.get("shared").unwrap().unwrap();
        assert_eq!(shared.value, b"v3");
        assert_eq!(shared.meta.version, 3);
        assert_eq!(store.len(), 4);
    }
}

mod clock_and_errors {
    use super::*;

    #[test]
    fn system_clock_returns_positive_monotonic_epoch_ms() {
        let clock = SystemClock::default();
        let first = clock.now_ms();
        let second = clock.now_ms();

        assert!(first > 0);
        assert!(second >= first);

        let mut store = KvStore::new(SystemClock);
        let meta = store
            .set(
                "sys",
                b"ok".to_vec(),
                SetOptions {
                    ttl_ms: Some(60_000),
                    ..SetOptions::default()
                },
            )
            .unwrap();
        assert!(meta.expires_at_ms.unwrap() >= first);
        assert_eq!(store.get("sys").unwrap().unwrap().value, b"ok");
    }

    #[test]
    fn store_error_display_and_error_trait() {
        let errors = [
            StoreError::EmptyKey,
            StoreError::NoActiveTransaction,
            StoreError::VersionMismatch {
                key: "doc".to_string(),
                expected: 3,
                actual: Some(2),
            },
            StoreError::VersionMismatch {
                key: "missing_doc".to_string(),
                expected: 1,
                actual: None,
            },
            StoreError::KeyAlreadyExists {
                key: "dup".to_string(),
            },
            StoreError::KeyNotFound {
                key: "absent".to_string(),
            },
        ];

        for err in &errors {
            let as_std_error: &dyn Error = err;
            let message = as_std_error.to_string();
            assert!(!message.is_empty());
        }

        assert!(errors[2].to_string().contains("doc"));
        assert!(errors[3].to_string().contains("missing_doc"));
        assert!(errors[4].to_string().contains("dup"));
        assert!(errors[5].to_string().contains("absent"));
    }
}
