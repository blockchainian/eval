use p2_kv_store::{Clock, Entry, KvError, KvStore, ManualClock, PutOptions, SystemClock, WriteResult};

fn manual_store(initial_ms: u64) -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(initial_ms))
}

fn ttl_options(ttl_ms: u64) -> PutOptions {
    PutOptions {
        ttl_ms: Some(ttl_ms),
        ..Default::default()
    }
}

mod basic_operations {
    use super::*;

    #[test]
    fn writes_reads_overwrites_deletes_and_counts() {
        let mut store = manual_store(1_000);

        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("missing"), Ok(None));

        let binary_val = vec![0x00, 0xff, 0x10, 0x7f];
        let first = store.put("bin", binary_val.clone()).unwrap();
        assert_eq!(
            first,
            WriteResult {
                version: 1,
                expires_at: None,
            }
        );

        // Verify query operations work through shared immutable reference.
        let readonly: &KvStore<ManualClock> = &store;
        assert!(!readonly.is_empty());
        assert_eq!(readonly.len(), 1);
        assert_eq!(
            readonly.get("bin"),
            Ok(Some(Entry {
                key: "bin".to_owned(),
                value: binary_val,
                version: 1,
                expires_at: None,
            }))
        );

        let second = store.put("bin", b"updated".as_slice()).unwrap();
        assert_eq!(
            second,
            WriteResult {
                version: 2,
                expires_at: None,
            }
        );
        assert_eq!(store.len(), 1);
        assert_eq!(store.get("bin").unwrap().unwrap().value, b"updated");

        store.put("other", b"v1".as_slice()).unwrap();
        assert_eq!(store.len(), 2);

        assert_eq!(store.delete("bin"), Ok(true));
        assert_eq!(store.delete("bin"), Ok(false));
        assert_eq!(store.get("bin"), Ok(None));
        assert_eq!(store.len(), 1);

        // Recreating a deleted key resets version to 1.
        let recreated = store.put("bin", b"fresh".as_slice()).unwrap();
        assert_eq!(recreated.version, 1);

        assert_eq!(store.delete("bin"), Ok(true));
        assert_eq!(store.delete("other"), Ok(true));
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn rejects_empty_key_on_point_operations() {
        let mut store = manual_store(100);

        assert_eq!(store.get(""), Err(KvError::EmptyKey));
        assert_eq!(store.put("", b"v".as_slice()), Err(KvError::EmptyKey));
        assert_eq!(
            store.put_with_options(
                "",
                b"v".as_slice(),
                PutOptions {
                    ttl_ms: Some(10),
                    only_if_absent: true,
                    only_if_present: true,
                    expected_version: Some(1),
                },
            ),
            Err(KvError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(KvError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));

        // Empty prefix is allowed on prefix scans.
        assert!(store.scan_prefix("", None).is_empty());
    }
}

mod ttl_and_expiration {
    use super::*;

    #[test]
    fn expires_at_boundary_and_resets_version_on_recreate() {
        let mut store = manual_store(1_000);

        let res = store
            .put_with_options("session", b"tok1".as_slice(), ttl_options(500))
            .unwrap();
        assert_eq!(
            res,
            WriteResult {
                version: 1,
                expires_at: Some(1_500),
            }
        );

        // Advance through shared reference to just before expiry.
        let readonly: &KvStore<ManualClock> = &store;
        assert_eq!(readonly.clock().advance(499), 1_499);
        assert_eq!(readonly.get("session").unwrap().unwrap().version, 1);
        assert_eq!(readonly.len(), 1);
        assert!(!readonly.is_empty());

        // Exact expiry boundary (now == expires_at) counts as expired.
        assert_eq!(readonly.clock().advance(1), 1_500);
        assert_eq!(readonly.get("session"), Ok(None));
        assert_eq!(readonly.len(), 0);
        assert!(readonly.is_empty());
        assert!(readonly.scan_prefix("", None).is_empty());

        // Deleting an expired key returns false.
        assert_eq!(store.delete("session"), Ok(false));

        // Recreating an expired key resets version to 1 and can be non-expiring.
        let recreated = store.put("session", b"tok2".as_slice()).unwrap();
        assert_eq!(
            recreated,
            WriteResult {
                version: 1,
                expires_at: None,
            }
        );
        assert_eq!(store.get("session").unwrap().unwrap().value, b"tok2");
    }

    #[test]
    fn zero_ttl_expires_immediately_and_saturates_on_overflow() {
        let mut store = manual_store(u64::MAX - 10);

        let zero = store
            .put_with_options("instant", b"gone".as_slice(), ttl_options(0))
            .unwrap();
        assert_eq!(
            zero,
            WriteResult {
                version: 1,
                expires_at: Some(u64::MAX - 10),
            }
        );
        assert_eq!(store.get("instant"), Ok(None));
        assert!(store.is_empty());

        // Saturating addition for TTL near u64::MAX.
        let saturated = store
            .put_with_options("far", b"stay".as_slice(), ttl_options(100))
            .unwrap();
        assert_eq!(saturated.expires_at, Some(u64::MAX));
        assert!(store.get("far").unwrap().is_some());

        // Saturating clock advance reaches u64::MAX, expiring the saturated entry.
        assert_eq!(store.clock().advance(1_000), u64::MAX);
        assert_eq!(store.get("far"), Ok(None));

        // Direct set timestamp moves clock deterministically.
        store.clock().set(500);
        assert_eq!(store.clock().now_ms(), 500);
    }

    #[test]
    fn purge_expired_cleans_current_scope_without_exposing_outer_shadowed_entries() {
        let mut store = manual_store(100);

        store.put("keep", b"base-keep".as_slice()).unwrap();
        store
            .put_with_options("expire_base", b"base-exp".as_slice(), ttl_options(50))
            .unwrap();
        store.put("shadowed", b"base-live".as_slice()).unwrap();

        store.clock().advance(60);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 2);

        // Inside a transaction: overwrite a live base key with an expiring entry and add a tx-only expiring key.
        store.begin();
        store
            .put_with_options("shadowed", b"tx-exp".as_slice(), ttl_options(20))
            .unwrap();
        store
            .put_with_options("tx_only_exp", b"tx-temp".as_slice(), ttl_options(20))
            .unwrap();
        store
            .put_with_options("tx_live", b"tx-stay".as_slice(), ttl_options(100))
            .unwrap();

        store.clock().advance(25);
        assert_eq!(store.get("shadowed"), Ok(None));
        assert_eq!(store.get("tx_only_exp"), Ok(None));

        // Purge inside transaction removes both expired tx entries, keeps base shadowed.
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.get("shadowed"), Ok(None));
        assert_eq!(store.get("tx_only_exp"), Ok(None));
        assert_eq!(store.get("tx_live").unwrap().unwrap().value, b"tx-stay");

        // Rolling back restores the outer shadowed entry.
        store.rollback().unwrap();
        assert_eq!(store.get("shadowed").unwrap().unwrap().value, b"base-live");

        // Repeating and committing removes the shadowed key from base as well.
        store.begin();
        store
            .put_with_options("shadowed", b"tx-exp2".as_slice(), ttl_options(10))
            .unwrap();
        store.clock().advance(10);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("shadowed"), Ok(None));
        store.commit().unwrap();
        assert_eq!(store.get("shadowed"), Ok(None));
    }
}

mod conditional_writes {
    use super::*;

    #[test]
    fn enforces_preconditions_and_precedence_without_mutating_on_failure() {
        let mut store = manual_store(1_000);

        // On absent key: only_if_present fails, expected_version fails, only_if_absent succeeds.
        assert_eq!(
            store.put_with_options(
                "k",
                b"v1".as_slice(),
                PutOptions {
                    only_if_present: true,
                    ..Default::default()
                },
            ),
            Err(KvError::KeyNotFound {
                key: "k".to_owned(),
            })
        );
        assert_eq!(
            store.put_with_options(
                "k",
                b"v1".as_slice(),
                PutOptions {
                    expected_version: Some(1),
                    ..Default::default()
                },
            ),
            Err(KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 1,
                actual: None,
            })
        );
        // Precedence on absent key: only_if_present before expected_version.
        assert_eq!(
            store.put_with_options(
                "k",
                b"v1".as_slice(),
                PutOptions {
                    only_if_absent: true,
                    only_if_present: true,
                    expected_version: Some(1),
                    ttl_ms: Some(100),
                },
            ),
            Err(KvError::KeyNotFound {
                key: "k".to_owned(),
            })
        );
        assert!(store.is_empty());

        let created = store
            .put_with_options(
                "k",
                b"v1".as_slice(),
                PutOptions {
                    only_if_absent: true,
                    ttl_ms: Some(200),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(
            created,
            WriteResult {
                version: 1,
                expires_at: Some(1_200),
            }
        );

        // On live key: precedence checks only_if_absent before expected_version.
        assert_eq!(
            store.put_with_options(
                "k",
                b"v2".as_slice(),
                PutOptions {
                    only_if_absent: true,
                    only_if_present: true,
                    expected_version: Some(99),
                    ttl_ms: None,
                },
            ),
            Err(KvError::KeyAlreadyExists {
                key: "k".to_owned(),
            })
        );

        // On live key: mismatched expected_version fails without modifying value/version.
        assert_eq!(
            store.put_with_options(
                "k",
                b"bad".as_slice(),
                PutOptions {
                    only_if_present: true,
                    expected_version: Some(2),
                    ..Default::default()
                },
            ),
            Err(KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");
        assert_eq!(store.get("k").unwrap().unwrap().version, 1);

        // Matching only_if_present + expected_version succeeds.
        let updated = store
            .put_with_options(
                "k",
                b"v2".as_slice(),
                PutOptions {
                    only_if_present: true,
                    expected_version: Some(1),
                    ttl_ms: Some(50),
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(
            updated,
            WriteResult {
                version: 2,
                expires_at: Some(1_050),
            }
        );

        // Once expired, key behaves as absent for all preconditions.
        store.clock().advance(50);
        assert_eq!(
            store.put_with_options(
                "k",
                b"v3".as_slice(),
                PutOptions {
                    only_if_present: true,
                    ..Default::default()
                },
            ),
            Err(KvError::KeyNotFound {
                key: "k".to_owned(),
            })
        );
        assert_eq!(
            store.put_with_options(
                "k",
                b"v3".as_slice(),
                PutOptions {
                    expected_version: Some(2),
                    ..Default::default()
                },
            ),
            Err(KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 2,
                actual: None,
            })
        );

        let recreated = store
            .put_with_options(
                "k",
                b"v3".as_slice(),
                PutOptions {
                    only_if_absent: true,
                    ..Default::default()
                },
            )
            .unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v3");
    }
}

mod conditional_deletes {
    use super::*;

    #[test]
    fn deletes_only_when_live_version_matches() {
        let mut store = manual_store(100);

        // Absent key fails with VersionMismatch (actual: None).
        assert_eq!(
            store.delete_if_version("a", 1),
            Err(KvError::VersionMismatch {
                key: "a".to_owned(),
                expected: 1,
                actual: None,
            })
        );

        store.put("a", b"v1".as_slice()).unwrap();
        store.put("a", b"v2".as_slice()).unwrap();

        // Mismatched version fails and leaves entry untouched.
        assert_eq!(
            store.delete_if_version("a", 1),
            Err(KvError::VersionMismatch {
                key: "a".to_owned(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert_eq!(store.get("a").unwrap().unwrap().version, 2);

        // Matching version removes key.
        assert_eq!(store.delete_if_version("a", 2), Ok(true));
        assert_eq!(store.get("a"), Ok(None));

        // Expired key fails with VersionMismatch (actual: None).
        store
            .put_with_options("exp", b"temp".as_slice(), ttl_options(10))
            .unwrap();
        store.clock().advance(10);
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
    fn scans_lexicographically_with_limits_expiration_and_transactions() {
        let mut store = manual_store(500);

        store.put("user:charlie", b"c".as_slice()).unwrap();
        store.put("user:alice", b"a".as_slice()).unwrap();
        store
            .put_with_options("user:bob", b"b".as_slice(), ttl_options(20))
            .unwrap();
        store.put("order:1", b"o1".as_slice()).unwrap();
        store.put("order:2", b"o2".as_slice()).unwrap();

        // Expire user:bob.
        store.clock().advance(20);

        let all_keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(all_keys, vec!["order:1", "order:2", "user:alice", "user:charlie"]);

        assert!(store.scan_prefix("user:", Some(0)).is_empty());
        assert_eq!(
            store
                .scan_prefix("user:", Some(1))
                .into_iter()
                .map(|e| e.key)
                .collect::<Vec<_>>(),
            vec!["user:alice"]
        );

        // Transactional writes, overwrites, and deletes reflect without duplicates.
        store.begin();
        store.put("user:alice", b"a-updated".as_slice()).unwrap();
        store.put("user:dave", b"d".as_slice()).unwrap();
        store.delete("user:charlie").unwrap();

        let tx_scan = store.scan_prefix("user:", None);
        let summary: Vec<(String, Vec<u8>, u64)> = tx_scan
            .into_iter()
            .map(|e| (e.key, e.value, e.version))
            .collect();
        assert_eq!(
            summary,
            vec![
                ("user:alice".to_owned(), b"a-updated".to_vec(), 2),
                ("user:dave".to_owned(), b"d".to_vec(), 1),
            ]
        );

        let limited_tx_scan: Vec<String> = store
            .scan_prefix("", Some(3))
            .into_iter()
            .map(|e| e.key)
            .collect();
        assert_eq!(limited_tx_scan, vec!["order:1", "order:2", "user:alice"]);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn rejects_commit_and_rollback_without_active_transaction() {
        let mut store = manual_store(0);

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
    }

    #[test]
    fn supports_single_and_nested_commit_rollback_combinations() {
        let mut store = manual_store(1_000);
        store.put("base", b"v1".as_slice()).unwrap();
        store.put("keep", b"k1".as_slice()).unwrap();

        // Depth 2: inner commit + outer rollback discards everything.
        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        store.put("outer", b"o1".as_slice()).unwrap();
        store.delete("base").unwrap();
        assert_eq!(store.get("base"), Ok(None));
        assert_eq!(store.len(), 2);

        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        store.put("inner", b"i1".as_slice()).unwrap();
        store.put("keep", b"k2".as_slice()).unwrap();
        assert_eq!(store.get("inner").unwrap().unwrap().value, b"i1");
        assert_eq!(store.get("keep").unwrap().unwrap().version, 2);
        assert_eq!(store.len(), 3);

        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("inner").unwrap().unwrap().value, b"i1");
        assert_eq!(store.get("keep").unwrap().unwrap().value, b"k2");

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("base").unwrap().unwrap().value, b"v1");
        assert_eq!(store.get("keep").unwrap().unwrap().value, b"k1");
        assert_eq!(store.get("outer"), Ok(None));
        assert_eq!(store.get("inner"), Ok(None));
        assert_eq!(store.len(), 2);

        // Depth 3: inner rollback + middle commit + outer commit.
        store.begin();
        store.put("l1", b"1".as_slice()).unwrap();

        store.begin();
        store.put("l2", b"2".as_slice()).unwrap();
        store.delete("base").unwrap();

        store.begin();
        assert_eq!(store.transaction_depth(), 3);
        store.put("l3", b"3".as_slice()).unwrap();
        store.put("l2", b"2-overwritten".as_slice()).unwrap();
        assert_eq!(store.get("l3").unwrap().unwrap().value, b"3");
        assert_eq!(store.get("l2").unwrap().unwrap().value, b"2-overwritten");
        assert_eq!(store.get("base"), Ok(None));

        // Rollback depth 3 only.
        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("l3"), Ok(None));
        assert_eq!(store.get("l2").unwrap().unwrap().value, b"2");
        assert_eq!(store.get("base"), Ok(None));

        // Commit depth 2 into depth 1, then depth 1 into base.
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 0);

        assert_eq!(store.get("base"), Ok(None));
        assert_eq!(store.get("keep").unwrap().unwrap().value, b"k1");
        assert_eq!(store.get("l1").unwrap().unwrap().value, b"1");
        assert_eq!(store.get("l2").unwrap().unwrap().value, b"2");
        assert_eq!(store.get("l3"), Ok(None));
        assert_eq!(store.len(), 3);
    }
}

mod clock_and_errors {
    use super::*;

    #[test]
    fn system_clock_returns_plausible_epoch_ms_and_works_with_default_store() {
        let clock = SystemClock;
        let now = clock.now_ms();
        assert!(now > 1_577_836_800_000, "expected Unix ms after 2020-01-01, got {now}");

        let mut store = KvStore::new();
        assert!(store.clock().now_ms() >= now);
        store.put("hello", b"world".as_slice()).unwrap();
        assert_eq!(store.get("hello").unwrap().unwrap().value, b"world");
    }

    #[test]
    fn formats_all_errors_with_human_readable_details() {
        let cases = [
            (KvError::EmptyKey, vec!["empty"]),
            (KvError::NoActiveTransaction, vec!["transaction"]),
            (
                KvError::VersionMismatch {
                    key: "alpha".to_owned(),
                    expected: 3,
                    actual: Some(2),
                },
                vec!["alpha", "3", "2"],
            ),
            (
                KvError::VersionMismatch {
                    key: "beta".to_owned(),
                    expected: 1,
                    actual: None,
                },
                vec!["beta", "1", "absent"],
            ),
            (
                KvError::KeyAlreadyExists {
                    key: "dup".to_owned(),
                },
                vec!["dup", "exists"],
            ),
            (
                KvError::KeyNotFound {
                    key: "ghost".to_owned(),
                },
                vec!["ghost", "not found"],
            ),
        ];

        for (error, expected_substrings) in cases {
            let rendered = error.to_string();
            for snippet in expected_substrings {
                assert!(
                    rendered.contains(snippet),
                    "expected '{rendered}' to contain '{snippet}'"
                );
            }
        }
    }
}
