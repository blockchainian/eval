use p2_kv_store::{Clock, Entry, KvError, KvStore, ManualClock, SystemClock, WriteMetadata, WriteOptions};

fn new_manual_store(initial_ms: u64) -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(initial_ms))
}

mod basic_operations {
    use super::*;

    #[test]
    fn writes_reads_arbitrary_bytes_and_increments_version() {
        let mut store = new_manual_store(1_000);

        assert!(store.is_empty());
        assert_eq!(store.count_live(), 0);
        assert_eq!(store.get("missing"), Ok(None));

        let first_meta = store.put("binary", vec![0x00, 0xFF, 0x10, 0x20]).unwrap();
        assert_eq!(
            first_meta,
            WriteMetadata {
                version: 1,
                expires_at_ms: None,
            }
        );

        let first_entry = store.get("binary").unwrap().unwrap();
        assert_eq!(
            first_entry,
            Entry {
                key: "binary".to_owned(),
                bytes: vec![0x00, 0xFF, 0x10, 0x20],
                version: 1,
                expires_at_ms: None,
            }
        );
        assert!(!store.is_empty());
        assert_eq!(store.count_live(), 1);

        let second_meta = store.put("binary", Vec::<u8>::new()).unwrap();
        assert_eq!(second_meta.version, 2);
        assert_eq!(second_meta.expires_at_ms, None);

        let second_entry = store.get("binary").unwrap().unwrap();
        assert_eq!(second_entry.bytes, Vec::<u8>::new());
        assert_eq!(second_entry.version, 2);
        assert_eq!(store.count_live(), 1);
    }

    #[test]
    fn deletes_live_and_absent_keys_and_resets_version_on_recreate() {
        let mut store = new_manual_store(1_000);

        assert_eq!(store.delete("alpha"), Ok(false));

        store.put("alpha", b"v1".to_vec()).unwrap();
        store.put("alpha", b"v2".to_vec()).unwrap();
        assert_eq!(store.count_live(), 1);

        assert_eq!(store.delete("alpha"), Ok(true));
        assert_eq!(store.delete("alpha"), Ok(false));
        assert_eq!(store.get("alpha"), Ok(None));
        assert!(store.is_empty());
        assert_eq!(store.count_live(), 0);

        let recreated = store.put("alpha", b"fresh".to_vec()).unwrap();
        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn query_operations_work_through_shared_reference() {
        let mut store = new_manual_store(500);
        store.put("k1", b"one".to_vec()).unwrap();

        let shared: &KvStore<ManualClock> = &store;
        assert_eq!(shared.now_ms(), 500);
        assert_eq!(shared.get("k1").unwrap().unwrap().bytes, b"one");
        assert_eq!(shared.scan_prefix("", None).len(), 1);
        assert_eq!(shared.count_live(), 1);
        assert!(!shared.is_empty());
        assert_eq!(shared.transaction_depth(), 0);

        shared.clock().advance_ms(250);
        assert_eq!(shared.now_ms(), 750);

        shared.clock().set_ms(2_000);
        assert_eq!(shared.now_ms(), 2_000);
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn rejects_empty_key_on_point_operations() {
        let mut store = new_manual_store(1_000);

        assert_eq!(store.get(""), Err(KvError::EmptyKey));
        assert_eq!(store.put("", b"x".to_vec()), Err(KvError::EmptyKey));
        assert_eq!(
            store.put_with_options(
                "",
                b"x".to_vec(),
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
    fn respects_before_expiry_and_exact_expiry_boundary() {
        let mut store = new_manual_store(1_000);

        let meta = store
            .put_with_options("session", b"tok".to_vec(), WriteOptions::new().with_ttl_ms(500))
            .unwrap();
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, Some(1_500));

        store.clock().set_ms(1_499);
        let before = store.get("session").unwrap().unwrap();
        assert_eq!(before.bytes, b"tok");
        assert_eq!(before.expires_at_ms, Some(1_500));
        assert_eq!(store.count_live(), 1);
        assert!(!store.is_empty());

        store.clock().advance_ms(1);
        assert_eq!(store.now_ms(), 1_500);
        assert_eq!(store.get("session"), Ok(None));
        assert_eq!(store.count_live(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("session"), Ok(false));
        assert!(store.scan_prefix("", None).is_empty());
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = new_manual_store(2_000);

        let meta = store
            .put_with_options("ephemeral", b"gone".to_vec(), WriteOptions::new().with_ttl_ms(0))
            .unwrap();
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, Some(2_000));

        assert_eq!(store.get("ephemeral"), Ok(None));
        assert_eq!(store.count_live(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn saturates_ttl_and_clock_advance_on_overflow() {
        let mut store = new_manual_store(u64::MAX - 10);

        let meta = store
            .put_with_options("max", b"ok".to_vec(), WriteOptions::new().with_ttl_ms(100))
            .unwrap();
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert!(store.get("max").unwrap().is_some());

        let saturated = store.clock().advance_ms(100);
        assert_eq!(saturated, u64::MAX);
        assert_eq!(store.get("max"), Ok(None));
    }

    #[test]
    fn recreating_expired_key_resets_version_to_one() {
        let mut store = new_manual_store(100);

        store
            .put_with_options("k", b"v1".to_vec(), WriteOptions::new().with_ttl_ms(50))
            .unwrap();
        let second = store
            .put_with_options("k", b"v2".to_vec(), WriteOptions::new().with_ttl_ms(50))
            .unwrap();
        assert_eq!(second.version, 2);

        store.clock().advance_ms(50);
        assert_eq!(store.get("k"), Ok(None));

        let recreated = store.put("k", b"v3".to_vec()).unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(recreated.expires_at_ms, None);
    }

    #[test]
    fn purges_expired_entries_at_store_scope() {
        let mut store = new_manual_store(1_000);

        store
            .put_with_options("short1", b"a".to_vec(), WriteOptions::new().with_ttl_ms(100))
            .unwrap();
        store
            .put_with_options("short2", b"b".to_vec(), WriteOptions::new().with_ttl_ms(200))
            .unwrap();
        store.put("permanent", b"c".to_vec()).unwrap();

        assert_eq!(store.purge_expired(), 0);

        store.clock().advance_ms(150);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);

        store.clock().advance_ms(100);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.count_live(), 1);
        assert_eq!(store.get("permanent").unwrap().unwrap().bytes, b"c");
    }

    #[test]
    fn purges_expired_entries_inside_transaction_without_exposing_outer_scope() {
        let mut store = new_manual_store(1_000);
        store.put("shadowed", b"outer_live".to_vec()).unwrap();
        store
            .put_with_options("outer_expiring", b"old".to_vec(), WriteOptions::new().with_ttl_ms(50))
            .unwrap();

        store.begin_transaction();
        store
            .put_with_options("shadowed", b"inner_short".to_vec(), WriteOptions::new().with_ttl_ms(50))
            .unwrap();
        store
            .put_with_options("inner_only", b"temp".to_vec(), WriteOptions::new().with_ttl_ms(50))
            .unwrap();

        store.clock().advance_ms(50);
        assert_eq!(store.get("shadowed"), Ok(None));

        // Only the two expired entries in the innermost transaction should be removed.
        let removed_in_tx = store.purge_expired();
        assert_eq!(removed_in_tx, 2);
        assert_eq!(store.purge_expired(), 0);

        // The outer live entry must remain hidden.
        assert_eq!(store.get("shadowed"), Ok(None));
        assert_eq!(store.get("inner_only"), Ok(None));

        // Rolling back restores the outer live entry, and outer_expiring is still purgeable at store scope.
        store.rollback_transaction().unwrap();
        assert_eq!(store.get("shadowed").unwrap().unwrap().bytes, b"outer_live");
        assert_eq!(store.purge_expired(), 1);
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn only_if_absent_succeeds_on_missing_and_expired_but_fails_on_live() {
        let mut store = new_manual_store(1_000);

        let created = store
            .put_with_options(
                "item",
                b"v1".to_vec(),
                WriteOptions::new().only_if_absent().with_ttl_ms(100),
            )
            .unwrap();
        assert_eq!(created.version, 1);

        let conflict = store.put_with_options(
            "item",
            b"v2".to_vec(),
            WriteOptions::new().only_if_absent(),
        );
        assert_eq!(
            conflict,
            Err(KvError::KeyAlreadyExists {
                key: "item".to_owned(),
            })
        );
        assert_eq!(store.get("item").unwrap().unwrap().bytes, b"v1");

        store.clock().advance_ms(100);
        let recreated = store
            .put_with_options("item", b"v3".to_vec(), WriteOptions::new().only_if_absent())
            .unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(store.get("item").unwrap().unwrap().bytes, b"v3");
    }

    #[test]
    fn only_if_present_requires_live_key() {
        let mut store = new_manual_store(1_000);

        let missing = store.put_with_options(
            "item",
            b"v1".to_vec(),
            WriteOptions::new().only_if_present(),
        );
        assert_eq!(
            missing,
            Err(KvError::KeyNotFound {
                key: "item".to_owned(),
            })
        );

        store
            .put_with_options("item", b"v1".to_vec(), WriteOptions::new().with_ttl_ms(100))
            .unwrap();
        let updated = store
            .put_with_options(
                "item",
                b"v2".to_vec(),
                WriteOptions::new().only_if_present().with_ttl_ms(100),
            )
            .unwrap();
        assert_eq!(updated.version, 2);

        store.clock().advance_ms(100);
        let expired = store.put_with_options(
            "item",
            b"v3".to_vec(),
            WriteOptions::new().only_if_present(),
        );
        assert_eq!(
            expired,
            Err(KvError::KeyNotFound {
                key: "item".to_owned(),
            })
        );
        assert_eq!(store.get("item"), Ok(None));
    }

    #[test]
    fn expected_version_checks_live_version_and_leaves_state_unchanged_on_error() {
        let mut store = new_manual_store(1_000);

        let on_absent = store.put_with_options(
            "doc",
            b"v1".to_vec(),
            WriteOptions::new().with_expected_version(1),
        );
        assert_eq!(
            on_absent,
            Err(KvError::VersionMismatch {
                key: "doc".to_owned(),
                expected: 1,
                actual: None,
            })
        );

        store
            .put_with_options("doc", b"v1".to_vec(), WriteOptions::new().with_ttl_ms(100))
            .unwrap();

        let wrong_version = store.put_with_options(
            "doc",
            b"bad".to_vec(),
            WriteOptions::new().with_expected_version(2),
        );
        assert_eq!(
            wrong_version,
            Err(KvError::VersionMismatch {
                key: "doc".to_owned(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("doc").unwrap().unwrap().bytes, b"v1");

        let matched = store
            .put_with_options(
                "doc",
                b"v2".to_vec(),
                WriteOptions::new().with_expected_version(1).with_ttl_ms(100),
            )
            .unwrap();
        assert_eq!(matched.version, 2);

        store.clock().advance_ms(100);
        let on_expired = store.put_with_options(
            "doc",
            b"v3".to_vec(),
            WriteOptions::new().with_expected_version(2),
        );
        assert_eq!(
            on_expired,
            Err(KvError::VersionMismatch {
                key: "doc".to_owned(),
                expected: 2,
                actual: None,
            })
        );
    }

    #[test]
    fn combined_preconditions_follow_strict_precedence() {
        let mut store = new_manual_store(1_000);

        // Absent key: only_if_present (step 3) takes precedence over expected_version (step 4).
        let absent_present_and_ver = store.put_with_options(
            "k",
            b"x".to_vec(),
            WriteOptions::new().only_if_present().with_expected_version(1),
        );
        assert_eq!(
            absent_present_and_ver,
            Err(KvError::KeyNotFound {
                key: "k".to_owned(),
            })
        );

        // Absent key: only_if_absent passes, then only_if_present fires before expected_version.
        let absent_all_three = store.put_with_options(
            "k",
            b"x".to_vec(),
            WriteOptions::new()
                .only_if_absent()
                .only_if_present()
                .with_expected_version(1),
        );
        assert_eq!(
            absent_all_three,
            Err(KvError::KeyNotFound {
                key: "k".to_owned(),
            })
        );

        // Absent key: only_if_absent passes, then expected_version fails.
        let absent_nx_and_ver = store.put_with_options(
            "k",
            b"x".to_vec(),
            WriteOptions::new().only_if_absent().with_expected_version(1),
        );
        assert_eq!(
            absent_nx_and_ver,
            Err(KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 1,
                actual: None,
            })
        );

        // Live key: only_if_absent (step 2) takes precedence over everything else.
        store.put("k", b"live".to_vec()).unwrap();
        let live_all_three = store.put_with_options(
            "k",
            b"x".to_vec(),
            WriteOptions::new()
                .only_if_absent()
                .only_if_present()
                .with_expected_version(99),
        );
        assert_eq!(
            live_all_three,
            Err(KvError::KeyAlreadyExists {
                key: "k".to_owned(),
            })
        );

        // Live key: only_if_present passes, then expected_version checks version.
        let live_present_bad_ver = store.put_with_options(
            "k",
            b"x".to_vec(),
            WriteOptions::new().only_if_present().with_expected_version(99),
        );
        assert_eq!(
            live_present_bad_ver,
            Err(KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 99,
                actual: Some(1),
            })
        );

        let live_present_good_ver = store
            .put_with_options(
                "k",
                b"updated".to_vec(),
                WriteOptions::new().only_if_present().with_expected_version(1),
            )
            .unwrap();
        assert_eq!(live_present_good_ver.version, 2);
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn deletes_only_when_live_version_matches() {
        let mut store = new_manual_store(1_000);

        assert_eq!(
            store.delete_if_version("missing", 1),
            Err(KvError::VersionMismatch {
                key: "missing".to_owned(),
                expected: 1,
                actual: None,
            })
        );

        store
            .put_with_options("k", b"v1".to_vec(), WriteOptions::new().with_ttl_ms(100))
            .unwrap();
        assert_eq!(
            store.delete_if_version("k", 2),
            Err(KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert!(store.get("k").unwrap().is_some());

        assert_eq!(store.delete_if_version("k", 1), Ok(true));
        assert_eq!(store.get("k"), Ok(None));

        store
            .put_with_options("exp", b"v1".to_vec(), WriteOptions::new().with_ttl_ms(50))
            .unwrap();
        store.clock().advance_ms(50);
        assert_eq!(
            store.delete_if_version("exp", 1),
            Err(KvError::VersionMismatch {
                key: "exp".to_owned(),
                expected: 1,
                actual: None,
            })
        );
    }
}

mod prefix_scans {
    use super::*;

    #[test]
    fn scans_lexicographically_with_empty_and_specific_prefixes_and_limits() {
        let mut store = new_manual_store(1_000);
        store.put("user:3", b"c".to_vec()).unwrap();
        store.put("user:1", b"a".to_vec()).unwrap();
        store.put("user:2", b"b".to_vec()).unwrap();
        store.put("order:1", b"o".to_vec()).unwrap();
        store
            .put_with_options("user:expired", b"e".to_vec(), WriteOptions::new().with_ttl_ms(10))
            .unwrap();

        store.clock().advance_ms(10);

        let all_keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(all_keys, vec!["order:1", "user:1", "user:2", "user:3"]);

        let user_keys: Vec<String> = store
            .scan_prefix("user:", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(user_keys, vec!["user:1", "user:2", "user:3"]);

        assert!(store.scan_prefix("user:", Some(0)).is_empty());

        let limited: Vec<String> = store
            .scan_prefix("user:", Some(2))
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(limited, vec!["user:1", "user:2"]);
    }

    #[test]
    fn reflects_uncommitted_writes_and_deletes_without_duplicates() {
        let mut store = new_manual_store(1_000);
        store.put("a:1", b"base1".to_vec()).unwrap();
        store.put("a:2", b"base2".to_vec()).unwrap();
        store.put("a:3", b"base3".to_vec()).unwrap();

        store.begin_transaction();
        store.put("a:2", b"tx1_2".to_vec()).unwrap();
        store.delete("a:3").unwrap();
        store.put("a:4", b"tx1_4".to_vec()).unwrap();

        store.begin_transaction();
        store.put("a:2", b"tx2_2".to_vec()).unwrap();
        store.put("a:0", b"tx2_0".to_vec()).unwrap();
        store
            .put_with_options("a:1", b"tx2_exp".to_vec(), WriteOptions::new().with_ttl_ms(0))
            .unwrap();

        let scanned = store.scan_prefix("a:", None);
        let pairs: Vec<(String, Vec<u8>)> = scanned
            .into_iter()
            .map(|entry| (entry.key, entry.bytes))
            .collect();
        assert_eq!(
            pairs,
            vec![
                ("a:0".to_owned(), b"tx2_0".to_vec()),
                ("a:2".to_owned(), b"tx2_2".to_vec()),
                ("a:4".to_owned(), b"tx1_4".to_vec()),
            ]
        );

        let limited: Vec<String> = store
            .scan_prefix("a:", Some(2))
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(limited, vec!["a:0", "a:2"]);
        assert_eq!(store.count_live(), 3);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_without_active_transaction_return_error() {
        let mut store = new_manual_store(1_000);

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.commit_transaction(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.rollback_transaction(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn single_level_commit_and_rollback_with_delete_shadowing() {
        let mut store = new_manual_store(1_000);
        store.put("keep", b"base".to_vec()).unwrap();
        store.put("drop", b"base".to_vec()).unwrap();

        store.begin_transaction();
        assert_eq!(store.transaction_depth(), 1);
        store.put("added", b"tx".to_vec()).unwrap();
        assert_eq!(store.delete("drop"), Ok(true));
        assert_eq!(store.get("drop"), Ok(None));
        assert_eq!(store.count_live(), 2);

        store.rollback_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("added"), Ok(None));
        assert_eq!(store.get("drop").unwrap().unwrap().bytes, b"base");
        assert_eq!(store.count_live(), 2);

        store.begin_transaction();
        store.put("added", b"committed".to_vec()).unwrap();
        store.delete("drop").unwrap();
        store.commit_transaction().unwrap();

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("added").unwrap().unwrap().bytes, b"committed");
        assert_eq!(store.get("drop"), Ok(None));
        assert_eq!(store.count_live(), 2);
    }

    #[test]
    fn nested_inner_commit_then_outer_rollback_discards_both() {
        let mut store = new_manual_store(1_000);
        store.put("k", b"base".to_vec()).unwrap();

        store.begin_transaction();
        store.put("k", b"tx1".to_vec()).unwrap();

        store.begin_transaction();
        assert_eq!(store.transaction_depth(), 2);
        store.put("k", b"tx2".to_vec()).unwrap();
        store.put("inner", b"v".to_vec()).unwrap();
        store.commit_transaction().unwrap();

        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("k").unwrap().unwrap().bytes, b"tx2");
        assert_eq!(store.get("inner").unwrap().unwrap().bytes, b"v");

        store.rollback_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("k").unwrap().unwrap().bytes, b"base");
        assert_eq!(store.get("inner"), Ok(None));
    }

    #[test]
    fn nested_depth_three_inner_rollback_and_outer_commit() {
        let mut store = new_manual_store(1_000);
        store.put("shared", b"v0".to_vec()).unwrap();

        store.begin_transaction();
        store.put("shared", b"v1".to_vec()).unwrap();
        store.put("lvl1", b"a".to_vec()).unwrap();

        store.begin_transaction();
        store.put("lvl2", b"b".to_vec()).unwrap();
        store.delete("shared").unwrap();

        store.begin_transaction();
        assert_eq!(store.transaction_depth(), 3);
        store.put("lvl3", b"c".to_vec()).unwrap();
        store.put("shared", b"v3".to_vec()).unwrap();
        assert_eq!(store.get("shared").unwrap().unwrap().bytes, b"v3");
        assert_eq!(store.get("shared").unwrap().unwrap().version, 1);

        // Roll back depth 3 -> depth 2 delete shadowing is restored.
        store.rollback_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("lvl3"), Ok(None));
        assert_eq!(store.get("shared"), Ok(None));
        assert_eq!(store.get("lvl2").unwrap().unwrap().bytes, b"b");

        // Commit depth 2 into depth 1, then commit depth 1 into base store.
        store.commit_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        store.commit_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 0);

        assert_eq!(store.get("shared"), Ok(None));
        assert_eq!(store.get("lvl1").unwrap().unwrap().bytes, b"a");
        assert_eq!(store.get("lvl2").unwrap().unwrap().bytes, b"b");
        assert_eq!(store.get("lvl3"), Ok(None));
        assert_eq!(store.count_live(), 2);
    }
}

mod clock_and_errors {
    use super::*;

    #[test]
    fn system_clock_returns_nonzero_epoch_ms_and_works_with_default_store() {
        let mut store = KvStore::new();
        let now_ms = SystemClock::new().now_ms();

        assert!(now_ms > 0);
        assert!(store.now_ms() > 0);

        store.put("ping", b"pong".to_vec()).unwrap();
        assert_eq!(store.get("ping").unwrap().unwrap().bytes, b"pong");
    }

    #[test]
    fn error_messages_are_human_readable_and_include_context() {
        let empty = KvError::EmptyKey.to_string();
        assert!(empty.contains("empty"));

        let no_tx = KvError::NoActiveTransaction.to_string();
        assert!(no_tx.contains("transaction"));

        let exists = KvError::KeyAlreadyExists {
            key: "alpha".to_owned(),
        }
        .to_string();
        assert!(exists.contains("alpha"));
        assert!(exists.contains("exists"));

        let not_found = KvError::KeyNotFound {
            key: "beta".to_owned(),
        }
        .to_string();
        assert!(not_found.contains("beta"));
        assert!(not_found.contains("not found"));

        let mismatch_live = KvError::VersionMismatch {
            key: "gamma".to_owned(),
            expected: 3,
            actual: Some(5),
        }
        .to_string();
        assert!(mismatch_live.contains("gamma"));
        assert!(mismatch_live.contains("3"));
        assert!(mismatch_live.contains("5"));

        let mismatch_absent = KvError::VersionMismatch {
            key: "delta".to_owned(),
            expected: 2,
            actual: None,
        }
        .to_string();
        assert!(mismatch_absent.contains("delta"));
        assert!(mismatch_absent.contains("2"));
        assert!(mismatch_absent.contains("absent"));
    }
}
