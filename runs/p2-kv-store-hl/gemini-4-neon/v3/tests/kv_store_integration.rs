use p2_kv_store::{Clock, Entry, KvError, KvStore, ManualClock, SystemClock, WriteMetadata, WriteOptions};

mod basic_operations {
    use super::*;

    #[test]
    fn writes_reads_overwrites_deletes_and_counts() {
        let mut store = KvStore::with_clock(ManualClock::new(1_000));

        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("missing").unwrap(), None);

        let meta1 = store.put("alpha", b"first".to_vec()).unwrap();
        assert_eq!(
            meta1,
            WriteMetadata {
                version: 1,
                expires_at: None,
            }
        );
        assert!(!store.is_empty());
        assert_eq!(store.len(), 1);

        let entry1 = store.get("alpha").unwrap().unwrap();
        assert_eq!(
            entry1,
            Entry {
                key: "alpha".to_string(),
                value: b"first".to_vec(),
                version: 1,
                expires_at: None,
            }
        );

        let meta2 = store.put("alpha", b"second".to_vec()).unwrap();
        assert_eq!(meta2.version, 2);
        assert_eq!(meta2.expires_at, None);
        assert_eq!(store.len(), 1);
        assert_eq!(store.get("alpha").unwrap().unwrap().value, b"second");

        assert!(store.delete("alpha").unwrap());
        assert!(!store.delete("alpha").unwrap());
        assert_eq!(store.get("alpha").unwrap(), None);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);

        // Recreating a deleted key resets its version to 1.
        let meta3 = store.put("alpha", b"reborn".to_vec()).unwrap();
        assert_eq!(meta3.version, 1);
    }

    #[test]
    fn stores_arbitrary_binary_values_and_supports_shared_queries() {
        let mut store = KvStore::with_clock(ManualClock::new(500));
        let binary_payload = vec![0x00, 0xFF, 0xFE, 0x01, 0x80];
        store.put("bin", binary_payload.clone()).unwrap();

        let shared: &KvStore<ManualClock> = &store;
        assert_eq!(shared.now_ms(), 500);
        assert_eq!(shared.clock().advance(25), 525);
        assert_eq!(shared.now_ms(), 525);
        assert_eq!(shared.get("bin").unwrap().unwrap().value, binary_payload);
        assert_eq!(shared.len(), 1);
        assert!(!shared.is_empty());
        assert_eq!(shared.transaction_depth(), 0);
        assert_eq!(shared.scan_prefix("b", None).len(), 1);
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn rejects_empty_key_on_point_operations() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        assert_eq!(store.get(""), Err(KvError::EmptyKey));
        assert_eq!(store.put("", b"v".to_vec()), Err(KvError::EmptyKey));
        assert_eq!(
            store.put_with_options(
                "",
                b"v".to_vec(),
                WriteOptions::new()
                    .only_if_absent()
                    .only_if_present()
                    .with_expected_version(1),
            ),
            Err(KvError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(KvError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
    }
}

mod ttl_and_expiration {
    use super::*;

    #[test]
    fn expires_at_exact_boundary_and_resets_version_on_recreation() {
        let clock = ManualClock::new(1_000);
        let mut store = KvStore::with_clock(clock.clone());

        let meta = store
            .put_with_options("session", b"tok".to_vec(), WriteOptions::new().with_ttl_ms(50))
            .unwrap();
        assert_eq!(
            meta,
            WriteMetadata {
                version: 1,
                expires_at: Some(1_050),
            }
        );

        // Just before expiry: still live.
        clock.set(1_049);
        assert_eq!(store.get("session").unwrap().unwrap().value, b"tok");
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        // At exact expiry timestamp: expired and invisible.
        clock.set(1_050);
        assert_eq!(store.get("session").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(!store.delete("session").unwrap());

        // Recreating an expired key starts back at version 1.
        let recreated = store.put("session", b"new-tok".to_vec()).unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(recreated.expires_at, None);
    }

    #[test]
    fn zero_ttl_expires_immediately_and_ttl_addition_saturates() {
        let clock = ManualClock::new(2_000);
        let mut store = KvStore::with_clock(clock.clone());

        let meta = store
            .put_with_options("ephemeral", b"x".to_vec(), WriteOptions::new().with_ttl_ms(0))
            .unwrap();
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at, Some(2_000));
        assert_eq!(store.get("ephemeral").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);

        clock.set(u64::MAX - 10);
        let saturated = store
            .put_with_options("far", b"y".to_vec(), WriteOptions::new().with_ttl_ms(100))
            .unwrap();
        assert_eq!(saturated.expires_at, Some(u64::MAX));
        assert!(store.get("far").unwrap().is_some());

        // Advancing clock saturates at u64::MAX and expires the saturated entry.
        assert_eq!(clock.advance(50), u64::MAX);
        assert_eq!(store.get("far").unwrap(), None);
    }

    #[test]
    fn purge_expired_cleans_current_scope_without_exposing_shadowed_outer_entries() {
        let clock = ManualClock::new(100);
        let mut store = KvStore::with_clock(clock.clone());

        store.put("outer_live", b"v1".to_vec()).unwrap();
        store
            .put_with_options("outer_exp", b"v1".to_vec(), WriteOptions::new().with_ttl_ms(50))
            .unwrap();

        store.begin_transaction();
        // Shadow `outer_live` with a short-lived entry and add a tx-only expiring key.
        store
            .put_with_options("outer_live", b"tx_v2".to_vec(), WriteOptions::new().with_ttl_ms(20))
            .unwrap();
        store
            .put_with_options("tx_only", b"tmp".to_vec(), WriteOptions::new().with_ttl_ms(20))
            .unwrap();

        clock.set(160);
        // Only the 2 entries in the innermost transaction should be purged.
        assert_eq!(store.purge_expired(), 2);
        // Purging again removes nothing.
        assert_eq!(store.purge_expired(), 0);
        // `outer_live` must remain shadowed (absent), not exposed from base!
        assert_eq!(store.get("outer_live").unwrap(), None);
        assert_eq!(store.get("tx_only").unwrap(), None);

        // Even if time is wound back, `outer_live` stays shadowed in this transaction.
        clock.set(100);
        assert_eq!(store.get("outer_live").unwrap(), None);

        // Rolling back restores `outer_live` from base, and `outer_exp` is still in base.
        store.rollback_transaction().unwrap();
        clock.set(160);
        assert_eq!(store.get("outer_live").unwrap().unwrap().value, b"v1");
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn enforces_only_if_absent_only_if_present_and_expected_version() {
        let clock = ManualClock::new(100);
        let mut store = KvStore::with_clock(clock.clone());

        // Absent key: only_if_present and expected_version fail without modifying state.
        assert_eq!(
            store.put_with_options("k", b"v".to_vec(), WriteOptions::new().only_if_present()),
            Err(KvError::KeyNotFound {
                key: "k".to_string()
            })
        );
        assert_eq!(
            store.put_with_options(
                "k",
                b"v".to_vec(),
                WriteOptions::new().with_expected_version(1),
            ),
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None,
            })
        );
        assert!(store.is_empty());

        // Absent key: only_if_absent succeeds.
        let created = store
            .put_with_options(
                "k",
                b"v1".to_vec(),
                WriteOptions::new().only_if_absent().with_ttl_ms(50),
            )
            .unwrap();
        assert_eq!(created.version, 1);

        // Live key: only_if_absent fails; wrong expected_version fails; state stays unchanged.
        assert_eq!(
            store.put_with_options("k", b"v2".to_vec(), WriteOptions::new().only_if_absent()),
            Err(KvError::KeyAlreadyExists {
                key: "k".to_string()
            })
        );
        assert_eq!(
            store.put_with_options(
                "k",
                b"v2".to_vec(),
                WriteOptions::new().with_expected_version(2),
            ),
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");

        // Live key: only_if_present + matching expected_version succeeds.
        let updated = store
            .put_with_options(
                "k",
                b"v2".to_vec(),
                WriteOptions::new()
                    .only_if_present()
                    .with_expected_version(1)
                    .with_ttl_ms(50),
            )
            .unwrap();
        assert_eq!(updated.version, 2);

        // Expired key counts as absent for all preconditions.
        clock.advance(50);
        assert_eq!(
            store.put_with_options("k", b"v3".to_vec(), WriteOptions::new().only_if_present()),
            Err(KvError::KeyNotFound {
                key: "k".to_string()
            })
        );
        assert_eq!(
            store.put_with_options(
                "k",
                b"v3".to_vec(),
                WriteOptions::new().with_expected_version(2),
            ),
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 2,
                actual: None,
            })
        );

        let recreated = store
            .put_with_options("k", b"v3".to_vec(), WriteOptions::new().only_if_absent())
            .unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v3");
    }

    #[test]
    fn enforces_precondition_precedence_order() {
        let mut store = KvStore::with_clock(ManualClock::new(0));
        store.put("live", b"v1".to_vec()).unwrap();

        // only_if_absent takes precedence over only_if_present and expected_version on a live key.
        assert_eq!(
            store.put_with_options(
                "live",
                b"v2".to_vec(),
                WriteOptions::new()
                    .only_if_absent()
                    .only_if_present()
                    .with_expected_version(99),
            ),
            Err(KvError::KeyAlreadyExists {
                key: "live".to_string()
            })
        );

        // only_if_present takes precedence over expected_version on an absent key.
        assert_eq!(
            store.put_with_options(
                "absent",
                b"v1".to_vec(),
                WriteOptions::new()
                    .only_if_absent()
                    .only_if_present()
                    .with_expected_version(1),
            ),
            Err(KvError::KeyNotFound {
                key: "absent".to_string()
            })
        );

        // only_if_absent + expected_version on an absent key reaches expected_version check.
        assert_eq!(
            store.put_with_options(
                "absent",
                b"v1".to_vec(),
                WriteOptions::new()
                    .only_if_absent()
                    .with_expected_version(1),
            ),
            Err(KvError::VersionMismatch {
                key: "absent".to_string(),
                expected: 1,
                actual: None,
            })
        );
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn deletes_only_when_live_version_matches() {
        let clock = ManualClock::new(100);
        let mut store = KvStore::with_clock(clock.clone());

        assert_eq!(
            store.delete_if_version("missing", 1),
            Err(KvError::VersionMismatch {
                key: "missing".to_string(),
                expected: 1,
                actual: None,
            })
        );

        store.put("item", b"v1".to_vec()).unwrap();
        store.put("item", b"v2".to_vec()).unwrap();

        assert_eq!(
            store.delete_if_version("item", 1),
            Err(KvError::VersionMismatch {
                key: "item".to_string(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert!(store.get("item").unwrap().is_some());

        assert!(store.delete_if_version("item", 2).unwrap());
        assert_eq!(store.get("item").unwrap(), None);

        // Expired key behaves as absent (actual: None).
        store
            .put_with_options("temp", b"x".to_vec(), WriteOptions::new().with_ttl_ms(10))
            .unwrap();
        clock.advance(10);
        assert_eq!(
            store.delete_if_version("temp", 1),
            Err(KvError::VersionMismatch {
                key: "temp".to_string(),
                expected: 1,
                actual: None,
            })
        );
    }
}

mod prefix_scans {
    use super::*;

    #[test]
    fn scans_lexicographically_with_limits_ttl_and_transactions() {
        let clock = ManualClock::new(1_000);
        let mut store = KvStore::with_clock(clock.clone());

        store.put("user:charlie", b"c".to_vec()).unwrap();
        store.put("user:alice", b"a".to_vec()).unwrap();
        store
            .put_with_options("user:bob", b"b".to_vec(), WriteOptions::new().with_ttl_ms(10))
            .unwrap();
        store.put("order:1", b"o1".to_vec()).unwrap();

        // Empty prefix returns all live keys in lexicographical order.
        let all_keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(
            all_keys,
            vec!["order:1", "user:alice", "user:bob", "user:charlie"]
        );

        // Limit 0 returns empty; finite limit caps results.
        assert!(store.scan_prefix("user:", Some(0)).is_empty());
        let limited: Vec<String> = store
            .scan_prefix("user:", Some(2))
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(limited, vec!["user:alice", "user:bob"]);

        // Expire `user:bob`, then open a transaction that updates `user:alice`,
        // deletes `user:charlie`, and adds `user:dave`.
        clock.advance(10);
        store.begin_transaction();
        store.put("user:alice", b"a-updated".to_vec()).unwrap();
        store.delete("user:charlie").unwrap();
        store.put("user:dave", b"d".to_vec()).unwrap();

        let scanned = store.scan_prefix("user:", None);
        let keys_and_vals: Vec<(String, Vec<u8>)> = scanned
            .into_iter()
            .map(|e| (e.key, e.value))
            .collect();
        assert_eq!(
            keys_and_vals,
            vec![
                ("user:alice".to_string(), b"a-updated".to_vec()),
                ("user:dave".to_string(), b"d".to_vec()),
            ]
        );
    }
}

mod transactions {
    use super::*;

    #[test]
    fn rejects_commit_and_rollback_without_active_transaction() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.commit_transaction(), Err(KvError::NoActiveTransaction));
        assert_eq!(
            store.rollback_transaction(),
            Err(KvError::NoActiveTransaction)
        );
    }

    #[test]
    fn supports_single_level_read_your_writes_delete_shadowing_commit_and_rollback() {
        let mut store = KvStore::with_clock(ManualClock::new(0));
        store.put("a", b"base-a".to_vec()).unwrap();
        store.put("b", b"base-b".to_vec()).unwrap();

        store.begin_transaction();
        assert_eq!(store.transaction_depth(), 1);
        store.put("a", b"tx-a".to_vec()).unwrap();
        store.delete("b").unwrap();
        store.put("c", b"tx-c".to_vec()).unwrap();

        assert_eq!(store.get("a").unwrap().unwrap().value, b"tx-a");
        assert_eq!(store.get("a").unwrap().unwrap().version, 2);
        assert_eq!(store.get("b").unwrap(), None);
        assert_eq!(store.get("c").unwrap().unwrap().value, b"tx-c");
        assert_eq!(store.len(), 2);

        store.rollback_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"base-a");
        assert_eq!(store.get("a").unwrap().unwrap().version, 1);
        assert_eq!(store.get("b").unwrap().unwrap().value, b"base-b");
        assert_eq!(store.get("c").unwrap(), None);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn nested_depth_2_inner_commit_outer_rollback_and_inner_rollback_outer_commit() {
        let mut store = KvStore::with_clock(ManualClock::new(0));
        store.put("k", b"base".to_vec()).unwrap();

        // Scenario 1: inner commit + outer rollback leaves base unchanged.
        store.begin_transaction();
        store.put("outer", b"1".to_vec()).unwrap();
        store.begin_transaction();
        assert_eq!(store.transaction_depth(), 2);
        store.put("k", b"inner".to_vec()).unwrap();
        store.commit_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"inner");

        store.rollback_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("outer").unwrap(), None);

        // Scenario 2: inner rollback + outer commit persists only outer changes.
        store.begin_transaction();
        store.put("outer", b"keep".to_vec()).unwrap();
        store.begin_transaction();
        store.delete("k").unwrap();
        store.put("inner", b"drop".to_vec()).unwrap();
        assert_eq!(store.get("k").unwrap(), None);
        store.rollback_transaction().unwrap();

        assert_eq!(store.get("k").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("inner").unwrap(), None);
        store.commit_transaction().unwrap();

        assert_eq!(store.get("k").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("outer").unwrap().unwrap().value, b"keep");
        assert_eq!(store.get("inner").unwrap(), None);
    }

    #[test]
    fn nested_depth_3_full_commit_and_deep_nesting() {
        let mut store = KvStore::with_clock(ManualClock::new(0));
        store.put("shared", b"v0".to_vec()).unwrap();

        store.begin_transaction(); // depth 1
        store.put("d1", b"1".to_vec()).unwrap();

        store.begin_transaction(); // depth 2
        store.put("shared", b"v2".to_vec()).unwrap();
        store.put("d2", b"2".to_vec()).unwrap();

        store.begin_transaction(); // depth 3
        assert_eq!(store.transaction_depth(), 3);
        store.delete("d1").unwrap();
        store.put("d3", b"3".to_vec()).unwrap();
        assert_eq!(store.get("d1").unwrap(), None);
        assert_eq!(store.get("shared").unwrap().unwrap().value, b"v2");

        store.commit_transaction().unwrap(); // 3 -> 2
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("d1").unwrap(), None);
        assert_eq!(store.get("d3").unwrap().unwrap().value, b"3");

        store.commit_transaction().unwrap(); // 2 -> 1
        assert_eq!(store.transaction_depth(), 1);
        store.commit_transaction().unwrap(); // 1 -> base
        assert_eq!(store.transaction_depth(), 0);

        assert_eq!(store.get("d1").unwrap(), None);
        assert_eq!(store.get("d2").unwrap().unwrap().value, b"2");
        assert_eq!(store.get("d3").unwrap().unwrap().value, b"3");
        assert_eq!(store.get("shared").unwrap().unwrap().value, b"v2");
        assert_eq!(store.get("shared").unwrap().unwrap().version, 2);

        // Verify arbitrary nesting depth works iteratively without stack issues.
        for _ in 0..100 {
            store.begin_transaction();
        }
        assert_eq!(store.transaction_depth(), 100);
        store.put("deep", b"ok".to_vec()).unwrap();
        for _ in 0..100 {
            store.commit_transaction().unwrap();
        }
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("deep").unwrap().unwrap().value, b"ok");
    }
}

mod clock_and_errors {
    use super::*;

    #[test]
    fn system_clock_returns_plausible_epoch_ms() {
        let clock = SystemClock::new();
        let now = clock.now_ms();
        // Sanity check: timestamp is after 2020-01-01T00:00:00Z in milliseconds.
        assert!(now > 1_577_836_800_000);

        let mut store = KvStore::new();
        let meta = store
            .put_with_options("sys", b"ok".to_vec(), WriteOptions::new().with_ttl_ms(60_000))
            .unwrap();
        assert!(meta.expires_at.unwrap() >= now);
        assert!(store.get("sys").unwrap().is_some());
    }

    #[test]
    fn errors_format_with_human_readable_messages() {
        let empty = KvError::EmptyKey.to_string();
        assert!(empty.to_lowercase().contains("empty"));

        let no_tx = KvError::NoActiveTransaction.to_string();
        assert!(no_tx.to_lowercase().contains("transaction"));

        let mismatch_some = KvError::VersionMismatch {
            key: "alpha".to_string(),
            expected: 3,
            actual: Some(2),
        }
        .to_string();
        assert!(mismatch_some.contains("alpha"));
        assert!(mismatch_some.contains('3'));
        assert!(mismatch_some.contains('2'));

        let mismatch_none = KvError::VersionMismatch {
            key: "beta".to_string(),
            expected: 1,
            actual: None,
        }
        .to_string();
        assert!(mismatch_none.contains("beta"));
        assert!(mismatch_none.contains('1'));

        let exists = KvError::KeyAlreadyExists {
            key: "gamma".to_string(),
        }
        .to_string();
        assert!(exists.contains("gamma"));

        let not_found = KvError::KeyNotFound {
            key: "delta".to_string(),
        }
        .to_string();
        assert!(not_found.contains("delta"));
    }
}
