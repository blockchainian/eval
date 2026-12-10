use p2_kv_store::{KvError, KvStore, ManualClock, WriteMetadata, WriteOptions};

mod conditional_writes {
    use super::*;

    #[test]
    fn puts_only_if_absent_on_absent_and_expired_keys_and_rejects_live_key() {
        let clock = ManualClock::new(1_000);
        let mut store = KvStore::with_clock(clock.clone());

        let first = store
            .put_with_options(
                "session",
                b"v1",
                WriteOptions::default()
                    .with_only_if_absent()
                    .with_ttl_ms(500),
            )
            .expect("absent key should succeed");

        assert_eq!(
            first,
            WriteMetadata {
                version: 1,
                expires_at: Some(1_500),
            }
        );

        let conflict = store.put_with_options(
            "session",
            b"v2",
            WriteOptions::default().with_only_if_absent(),
        );

        assert_eq!(
            conflict,
            Err(KvError::KeyAlreadyExists {
                key: "session".to_string(),
            })
        );

        let unchanged = store
            .get("session")
            .expect("get should succeed")
            .expect("live entry should remain unchanged");

        assert_eq!(unchanged.value, b"v1");
        assert_eq!(unchanged.version, 1);
        assert_eq!(unchanged.expires_at, Some(1_500));

        clock.advance(500);

        let recreated = store
            .put_with_options(
                "session",
                b"reborn",
                WriteOptions::default().with_only_if_absent(),
            )
            .expect("expired key should be treated as absent");

        assert_eq!(
            recreated,
            WriteMetadata {
                version: 1,
                expires_at: None,
            }
        );

        let entry = store
            .get("session")
            .expect("get should succeed")
            .expect("recreated entry should exist");

        assert_eq!(entry.value, b"reborn");
        assert_eq!(entry.version, 1);
        assert_eq!(entry.expires_at, None);
    }

    #[test]
    fn puts_only_if_present_on_live_key_and_rejects_absent_or_expired_key() {
        let clock = ManualClock::new(2_000);
        let mut store = KvStore::with_clock(clock.clone());

        let missing = store.put_with_options(
            "config",
            b"init",
            WriteOptions::default().with_only_if_present(),
        );

        assert_eq!(
            missing,
            Err(KvError::KeyNotFound {
                key: "config".to_string(),
            })
        );
        assert_eq!(store.get("config").expect("get should succeed"), None);
        assert!(store.is_empty());

        store
            .put_with_options(
                "config",
                b"v1",
                WriteOptions::default().with_ttl_ms(300),
            )
            .expect("initial put should succeed");

        let updated = store
            .put_with_options(
                "config",
                b"v2",
                WriteOptions::default()
                    .with_only_if_present()
                    .with_ttl_ms(300),
            )
            .expect("live key update should succeed");

        assert_eq!(
            updated,
            WriteMetadata {
                version: 2,
                expires_at: Some(2_300),
            }
        );

        let live = store
            .get("config")
            .expect("get should succeed")
            .expect("updated entry should be present");

        assert_eq!(live.value, b"v2");
        assert_eq!(live.version, 2);

        clock.advance(300);

        let expired = store.put_with_options(
            "config",
            b"v3",
            WriteOptions::default().with_only_if_present(),
        );

        assert_eq!(
            expired,
            Err(KvError::KeyNotFound {
                key: "config".to_string(),
            })
        );
        assert_eq!(store.get("config").expect("get should succeed"), None);
        assert_eq!(store.count(), 0);
    }

    #[test]
    fn puts_with_expected_version_and_leaves_state_unchanged_on_mismatch() {
        let clock = ManualClock::new(500);
        let mut store = KvStore::with_clock(clock.clone());

        let absent_err = store.put_with_options(
            "doc",
            b"first",
            WriteOptions::default().with_expected_version(1),
        );

        assert_eq!(
            absent_err,
            Err(KvError::VersionMismatch {
                key: "doc".to_string(),
                expected: 1,
                actual: None,
            })
        );
        assert_eq!(store.get("doc").expect("get should succeed"), None);

        store
            .put_with_options("doc", b"v1", WriteOptions::default().with_ttl_ms(200))
            .expect("seed put should succeed");

        let wrong_version = store.put_with_options(
            "doc",
            b"stale",
            WriteOptions::default().with_expected_version(2),
        );

        assert_eq!(
            wrong_version,
            Err(KvError::VersionMismatch {
                key: "doc".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );

        let still_v1 = store
            .get("doc")
            .expect("get should succeed")
            .expect("entry should remain intact");

        assert_eq!(still_v1.value, b"v1");
        assert_eq!(still_v1.version, 1);

        let matched = store
            .put_with_options(
                "doc",
                b"v2",
                WriteOptions::default()
                    .with_expected_version(1)
                    .with_ttl_ms(200),
            )
            .expect("matching version should succeed");

        assert_eq!(
            matched,
            WriteMetadata {
                version: 2,
                expires_at: Some(700),
            }
        );

        clock.advance(200);

        let expired_err = store.put_with_options(
            "doc",
            b"v3",
            WriteOptions::default().with_expected_version(2),
        );

        assert_eq!(
            expired_err,
            Err(KvError::VersionMismatch {
                key: "doc".to_string(),
                expected: 2,
                actual: None,
            })
        );
        assert_eq!(store.get("doc").expect("get should succeed"), None);
    }

    #[test]
    fn enforces_precondition_precedence_for_combined_write_options() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        let absent_both_flags = store.put_with_options(
            "k",
            b"val",
            WriteOptions::default()
                .with_only_if_absent()
                .with_only_if_present(),
        );

        assert_eq!(
            absent_both_flags,
            Err(KvError::KeyNotFound {
                key: "k".to_string(),
            })
        );

        let absent_with_version = store.put_with_options(
            "k",
            b"val",
            WriteOptions::default()
                .with_only_if_absent()
                .with_expected_version(1),
        );

        assert_eq!(
            absent_with_version,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None,
            })
        );

        let present_with_version_absent = store.put_with_options(
            "k",
            b"val",
            WriteOptions::default()
                .with_only_if_present()
                .with_expected_version(1),
        );

        assert_eq!(
            present_with_version_absent,
            Err(KvError::KeyNotFound {
                key: "k".to_string(),
            })
        );

        store.put("k", b"v1").expect("seed put should succeed");

        let live_both_flags = store.put_with_options(
            "k",
            b"v2",
            WriteOptions::default()
                .with_only_if_absent()
                .with_only_if_present(),
        );

        assert_eq!(
            live_both_flags,
            Err(KvError::KeyAlreadyExists {
                key: "k".to_string(),
            })
        );

        let live_absent_and_version = store.put_with_options(
            "k",
            b"v2",
            WriteOptions::default()
                .with_only_if_absent()
                .with_expected_version(99),
        );

        assert_eq!(
            live_absent_and_version,
            Err(KvError::KeyAlreadyExists {
                key: "k".to_string(),
            })
        );

        let live_present_wrong_version = store.put_with_options(
            "k",
            b"v2",
            WriteOptions::default()
                .with_only_if_present()
                .with_expected_version(2),
        );

        assert_eq!(
            live_present_wrong_version,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 2,
                actual: Some(1),
            })
        );

        let live_present_matching_version = store
            .put_with_options(
                "k",
                b"v2",
                WriteOptions::default()
                    .with_only_if_present()
                    .with_expected_version(1),
            )
            .expect("present and matching version should succeed");

        assert_eq!(
            live_present_matching_version,
            WriteMetadata {
                version: 2,
                expires_at: None,
            }
        );

        let entry = store
            .get("k")
            .expect("get should succeed")
            .expect("entry should exist");

        assert_eq!(entry.value, b"v2");
        assert_eq!(entry.version, 2);
    }

    #[test]
    fn combines_ttl_with_conditional_write_options() {
        let clock = ManualClock::new(10_000);
        let mut store = KvStore::with_clock(clock.clone());

        let created = store
            .put_with_options(
                "lease",
                b"holder-a",
                WriteOptions::default()
                    .with_only_if_absent()
                    .with_ttl_ms(1_000),
            )
            .expect("conditional create with ttl should succeed");

        assert_eq!(
            created,
            WriteMetadata {
                version: 1,
                expires_at: Some(11_000),
            }
        );

        clock.advance(400);

        let renewed = store
            .put_with_options(
                "lease",
                b"holder-a",
                WriteOptions::default()
                    .with_only_if_present()
                    .with_expected_version(1)
                    .with_ttl_ms(1_000),
            )
            .expect("conditional renewal with ttl should succeed");

        assert_eq!(
            renewed,
            WriteMetadata {
                version: 2,
                expires_at: Some(11_400),
            }
        );

        clock.advance(999);

        let still_live = store
            .get("lease")
            .expect("get should succeed")
            .expect("lease should still be live just before expiry");

        assert_eq!(still_live.version, 2);
        assert_eq!(still_live.expires_at, Some(11_400));

        clock.advance(1);

        assert_eq!(store.get("lease").expect("get should succeed"), None);
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn deletes_when_expected_version_matches() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        store.put("item", b"v1").expect("first put should succeed");
        store.put("item", b"v2").expect("second put should succeed");

        let deleted = store
            .delete_if_version("item", 2)
            .expect("matching version delete should succeed");

        assert!(deleted);
        assert_eq!(store.get("item").expect("get should succeed"), None);
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_mismatched_version_and_preserves_entry() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        store.put("item", b"v1").expect("first put should succeed");
        store.put("item", b"v2").expect("second put should succeed");

        let err = store.delete_if_version("item", 1);

        assert_eq!(
            err,
            Err(KvError::VersionMismatch {
                key: "item".to_string(),
                expected: 1,
                actual: Some(2),
            })
        );

        let preserved = store
            .get("item")
            .expect("get should succeed")
            .expect("entry should remain intact");

        assert_eq!(preserved.value, b"v2");
        assert_eq!(preserved.version, 2);
    }

    #[test]
    fn rejects_absent_and_expired_keys_with_none_actual_version() {
        let clock = ManualClock::new(500);
        let mut store = KvStore::with_clock(clock.clone());

        let absent_err = store.delete_if_version("missing", 1);

        assert_eq!(
            absent_err,
            Err(KvError::VersionMismatch {
                key: "missing".to_string(),
                expected: 1,
                actual: None,
            })
        );

        store
            .put_with_options("temp", b"data", WriteOptions::default().with_ttl_ms(100))
            .expect("put with ttl should succeed");

        clock.advance(100);

        let expired_err = store.delete_if_version("temp", 1);

        assert_eq!(
            expired_err,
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
    fn scans_all_and_filtered_live_keys_in_lexicographical_order() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        store.put("user:20", b"bob").expect("put should succeed");
        store.put("order:1", b"o1").expect("put should succeed");
        store.put("user:10", b"alice").expect("put should succeed");
        store.put("user:30", b"carol").expect("put should succeed");
        store.put("alpha", b"a").expect("put should succeed");

        let all_keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();

        assert_eq!(
            all_keys,
            vec!["alpha", "order:1", "user:10", "user:20", "user:30"]
        );

        let user_keys: Vec<String> = store
            .scan_prefix("user:", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();

        assert_eq!(user_keys, vec!["user:10", "user:20", "user:30"]);
    }

    #[test]
    fn applies_zero_finite_and_unbounded_limits() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        store.put("k:3", b"3").expect("put should succeed");
        store.put("k:1", b"1").expect("put should succeed");
        store.put("k:4", b"4").expect("put should succeed");
        store.put("k:2", b"2").expect("put should succeed");

        assert!(store.scan_prefix("k:", Some(0)).is_empty());

        let first_two: Vec<String> = store
            .scan_prefix("k:", Some(2))
            .into_iter()
            .map(|entry| entry.key)
            .collect();

        assert_eq!(first_two, vec!["k:1", "k:2"]);

        let unbounded: Vec<String> = store
            .scan_prefix("k:", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();

        assert_eq!(unbounded, vec!["k:1", "k:2", "k:3", "k:4"]);
    }

    #[test]
    fn excludes_expired_entries_from_prefix_scans() {
        let clock = ManualClock::new(1_000);
        let mut store = KvStore::with_clock(clock.clone());

        store
            .put_with_options("cache:a", b"1", WriteOptions::default().with_ttl_ms(100))
            .expect("put should succeed");
        store
            .put_with_options("cache:b", b"2", WriteOptions::default().with_ttl_ms(500))
            .expect("put should succeed");
        store.put("cache:c", b"3").expect("put should succeed");

        clock.advance(100);

        let remaining: Vec<String> = store
            .scan_prefix("cache:", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();

        assert_eq!(remaining, vec!["cache:b", "cache:c"]);

        let limited: Vec<String> = store
            .scan_prefix("cache:", Some(1))
            .into_iter()
            .map(|entry| entry.key)
            .collect();

        assert_eq!(limited, vec!["cache:b"]);
    }

    #[test]
    fn reflects_uncommitted_writes_overwrites_without_duplicates_and_deletes() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        store.put("ns:a", b"base-a").expect("put should succeed");
        store.put("ns:b", b"base-b").expect("put should succeed");
        store.put("ns:c", b"base-c").expect("put should succeed");

        store.begin();
        store.put("ns:b", b"tx-b").expect("overwrite should succeed");
        store.put("ns:d", b"tx-d").expect("insert should succeed");
        store.delete("ns:c").expect("delete should succeed");

        let scanned = store.scan_prefix("ns:", None);
        let pairs: Vec<(String, Vec<u8>, u64)> = scanned
            .into_iter()
            .map(|entry| (entry.key, entry.value, entry.version))
            .collect();

        assert_eq!(
            pairs,
            vec![
                ("ns:a".to_string(), b"base-a".to_vec(), 1),
                ("ns:b".to_string(), b"tx-b".to_vec(), 2),
                ("ns:d".to_string(), b"tx-d".to_vec(), 1),
            ]
        );

        let limited: Vec<String> = store
            .scan_prefix("ns:", Some(2))
            .into_iter()
            .map(|entry| entry.key)
            .collect();

        assert_eq!(limited, vec!["ns:a", "ns:b"]);

        store.rollback().expect("rollback should succeed");

        let after_rollback: Vec<(String, Vec<u8>)> = store
            .scan_prefix("ns:", None)
            .into_iter()
            .map(|entry| (entry.key, entry.value))
            .collect();

        assert_eq!(
            after_rollback,
            vec![
                ("ns:a".to_string(), b"base-a".to_vec()),
                ("ns:b".to_string(), b"base-b".to_vec()),
                ("ns:c".to_string(), b"base-c".to_vec()),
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
        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.transaction_depth(), 0);
    }

    #[test]
    fn isolates_single_level_transaction_until_commit_or_rollback() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        store.put("base", b"orig").expect("seed put should succeed");

        store.begin();
        assert_eq!(store.transaction_depth(), 1);

        store.put("tx_only", b"new").expect("tx put should succeed");
        store.delete("base").expect("tx delete should succeed");

        assert_eq!(store.get("base").expect("get should succeed"), None);
        assert_eq!(
            store
                .get("tx_only")
                .expect("get should succeed")
                .expect("tx_only should be visible")
                .value,
            b"new"
        );
        assert_eq!(store.count(), 1);
        assert!(!store.is_empty());

        store.delete("tx_only").expect("tx delete should succeed");

        assert_eq!(store.count(), 0);
        assert!(store.is_empty());

        store.rollback().expect("rollback should succeed");

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.count(), 1);
        assert!(!store.is_empty());
        assert_eq!(
            store
                .get("base")
                .expect("get should succeed")
                .expect("base should be restored")
                .value,
            b"orig"
        );
        assert_eq!(store.get("tx_only").expect("get should succeed"), None);

        store.begin();
        store
            .put("base", b"updated")
            .expect("tx overwrite should succeed");
        store.put("added", b"yes").expect("tx add should succeed");
        store.commit().expect("commit should succeed");

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.count(), 2);
        assert_eq!(
            store
                .get("base")
                .expect("get should succeed")
                .expect("base should be updated")
                .value,
            b"updated"
        );
        assert_eq!(
            store
                .get("added")
                .expect("get should succeed")
                .expect("added should be persisted")
                .value,
            b"yes"
        );
    }

    #[test]
    fn discards_inner_commit_when_outer_transaction_rolls_back() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        store.put("k", b"base").expect("seed put should succeed");

        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        store.put("outer", b"1").expect("outer put should succeed");

        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        store.put("k", b"inner").expect("inner put should succeed");
        store.put("inner", b"2").expect("inner put should succeed");
        store.commit().expect("inner commit should succeed");

        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(
            store
                .get("k")
                .expect("get should succeed")
                .expect("inner write should be visible in outer")
                .value,
            b"inner"
        );
        assert_eq!(
            store
                .get("inner")
                .expect("get should succeed")
                .expect("inner key should be visible in outer")
                .value,
            b"2"
        );

        store.rollback().expect("outer rollback should succeed");

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(
            store
                .get("k")
                .expect("get should succeed")
                .expect("base key should remain intact")
                .value,
            b"base"
        );
        assert_eq!(store.get("outer").expect("get should succeed"), None);
        assert_eq!(store.get("inner").expect("get should succeed"), None);
    }

    #[test]
    fn persists_only_outer_changes_when_inner_rolls_back_and_outer_commits() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        store.put("k", b"base").expect("seed put should succeed");

        store.begin();
        store.put("k", b"outer").expect("outer put should succeed");
        store
            .put("outer_only", b"keep")
            .expect("outer put should succeed");

        store.begin();
        store.put("k", b"inner").expect("inner put should succeed");
        store
            .put("inner_only", b"drop")
            .expect("inner put should succeed");
        store
            .delete("outer_only")
            .expect("inner delete should succeed");
        store.rollback().expect("inner rollback should succeed");

        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(
            store
                .get("k")
                .expect("get should succeed")
                .expect("outer value should be restored")
                .value,
            b"outer"
        );
        assert_eq!(
            store
                .get("outer_only")
                .expect("get should succeed")
                .expect("outer_only should be restored")
                .value,
            b"keep"
        );
        assert_eq!(store.get("inner_only").expect("get should succeed"), None);

        store.commit().expect("outer commit should succeed");

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(
            store
                .get("k")
                .expect("get should succeed")
                .expect("outer write should persist")
                .value,
            b"outer"
        );
        assert_eq!(
            store
                .get("outer_only")
                .expect("get should succeed")
                .expect("outer_only should persist")
                .value,
            b"keep"
        );
        assert_eq!(store.get("inner_only").expect("get should succeed"), None);
    }

    #[test]
    fn commits_depth_two_nested_transaction_into_base_on_outer_commit() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        store.put("a", b"base-a").expect("seed put should succeed");
        store.put("b", b"base-b").expect("seed put should succeed");

        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        store.put("a", b"outer-a").expect("outer put should succeed");

        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        store.delete("b").expect("inner delete should succeed");
        store.put("c", b"inner-c").expect("inner put should succeed");
        store.commit().expect("inner commit should succeed");

        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("b").expect("get should succeed"), None);
        assert_eq!(
            store
                .get("c")
                .expect("get should succeed")
                .expect("inner key should merge into outer")
                .value,
            b"inner-c"
        );

        store.commit().expect("outer commit should succeed");

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(
            store
                .get("a")
                .expect("get should succeed")
                .expect("outer key should be in base")
                .value,
            b"outer-a"
        );
        assert_eq!(store.get("b").expect("get should succeed"), None);
        assert_eq!(
            store
                .get("c")
                .expect("get should succeed")
                .expect("inner key should be in base")
                .value,
            b"inner-c"
        );
        assert_eq!(store.count(), 2);
    }

    #[test]
    fn handles_depth_three_nested_transactions_with_shadowing_conditionals_and_mixed_outcomes() {
        let mut store = KvStore::with_clock(ManualClock::new(0));

        store.put("base", b"b0").expect("seed put should succeed");
        store
            .put("shadow", b"s0")
            .expect("seed put should succeed");
        store
            .put("cond", b"c0")
            .expect("seed put should succeed");

        assert_eq!(store.transaction_depth(), 0);

        store.begin();
        assert_eq!(store.transaction_depth(), 1);

        store.put("l1", b"v1").expect("l1 put should succeed");
        store.put("shadow", b"s1").expect("l1 overwrite should succeed");

        store.begin();
        assert_eq!(store.transaction_depth(), 2);

        store.put("l2", b"v2").expect("l2 put should succeed");
        store.delete("shadow").expect("l2 delete should shadow l1 and base");

        let conditional_update = store
            .put_with_options(
                "cond",
                b"c2",
                WriteOptions::default()
                    .with_only_if_present()
                    .with_expected_version(1),
            )
            .expect("conditional update at depth 2 should succeed");

        assert_eq!(conditional_update.version, 2);
        assert_eq!(store.get("shadow").expect("get should succeed"), None);

        store.begin();
        assert_eq!(store.transaction_depth(), 3);

        let recreated_shadow = store
            .put_with_options(
                "shadow",
                b"s3",
                WriteOptions::default().with_only_if_absent(),
            )
            .expect("shadowed key should appear absent at depth 3");

        assert_eq!(recreated_shadow.version, 1);

        let deleted_cond = store
            .delete_if_version("cond", 2)
            .expect("conditional delete at depth 3 should see depth 2 version");

        assert!(deleted_cond);
        assert_eq!(store.get("cond").expect("get should succeed"), None);
        assert_eq!(
            store
                .get("l1")
                .expect("get should succeed")
                .expect("depth 3 should read depth 1")
                .value,
            b"v1"
        );
        assert_eq!(
            store
                .get("l2")
                .expect("get should succeed")
                .expect("depth 3 should read depth 2")
                .value,
            b"v2"
        );

        store.rollback().expect("depth 3 rollback should succeed");
        assert_eq!(store.transaction_depth(), 2);

        assert_eq!(store.get("shadow").expect("get should succeed"), None);
        assert_eq!(
            store
                .get("cond")
                .expect("get should succeed")
                .expect("depth 2 update should be restored")
                .value,
            b"c2"
        );

        store.begin();
        assert_eq!(store.transaction_depth(), 3);

        store
            .put_with_options(
                "cond",
                b"c3",
                WriteOptions::default().with_expected_version(2),
            )
            .expect("depth 3 conditional update should succeed");
        store.delete("base").expect("depth 3 delete should shadow base");
        store.commit().expect("depth 3 commit should merge into depth 2");
        assert_eq!(store.transaction_depth(), 2);

        store.commit().expect("depth 2 commit should merge into depth 1");
        assert_eq!(store.transaction_depth(), 1);

        assert_eq!(store.get("base").expect("get should succeed"), None);
        assert_eq!(store.get("shadow").expect("get should succeed"), None);
        assert_eq!(
            store
                .get("cond")
                .expect("get should succeed")
                .expect("depth 3 write should reach depth 1")
                .value,
            b"c3"
        );
        assert_eq!(
            store
                .get("cond")
                .expect("get should succeed")
                .expect("depth 3 write should reach depth 1")
                .version,
            3
        );

        store.commit().expect("depth 1 commit should persist to base");
        assert_eq!(store.transaction_depth(), 0);

        assert_eq!(store.get("base").expect("get should succeed"), None);
        assert_eq!(store.get("shadow").expect("get should succeed"), None);
        assert_eq!(
            store
                .get("l1")
                .expect("get should succeed")
                .expect("l1 should persist")
                .value,
            b"v1"
        );
        assert_eq!(
            store
                .get("l2")
                .expect("get should succeed")
                .expect("l2 should persist")
                .value,
            b"v2"
        );
        assert_eq!(
            store
                .get("cond")
                .expect("get should succeed")
                .expect("cond should persist")
                .value,
            b"c3"
        );
        assert_eq!(store.count(), 3);
    }
}
