use p2_kv_store::{Entry, Error, KvStore, ManualClock, WriteMetadata, WriteOptions};

fn store_at(now_ms: u64) -> (KvStore, ManualClock) {
    let clock = ManualClock::new(now_ms);
    (KvStore::with_clock(clock.clone()), clock)
}

fn ttl(ttl_ms: u64) -> WriteOptions {
    WriteOptions {
        ttl_ms: Some(ttl_ms),
        ..WriteOptions::default()
    }
}

fn keys<'a>(entries: impl IntoIterator<Item = &'a Entry>) -> Vec<&'a str> {
    entries
        .into_iter()
        .map(|entry| entry.key.as_str())
        .collect()
}

mod entries {
    use super::*;

    #[test]
    fn writes_reads_overwrites_and_deletes_bytes() {
        let (mut store, _) = store_at(10);
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.get("é"), Ok(None));

        assert_eq!(
            store.set("é", [0, 255, 17]),
            Ok(WriteMetadata {
                version: 1,
                expires_at_ms: None,
            })
        );
        assert_eq!(
            store.get("é"),
            Ok(Some(&Entry {
                key: "é".into(),
                value: vec![0, 255, 17],
                version: 1,
                expires_at_ms: None,
            }))
        );
        assert_eq!(store.set("é", []).unwrap().version, 2);
        assert_eq!(store.get("é").unwrap().unwrap().value, []);
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        assert_eq!(store.delete("é"), Ok(true));
        assert_eq!(store.delete("é"), Ok(false));
        assert_eq!(store.get("é"), Ok(None));
        assert!(store.is_empty());
        assert_eq!(store.set("é", [1]).unwrap().version, 1);
    }

    #[test]
    fn rejects_empty_point_keys_before_other_checks() {
        let (mut store, _) = store_at(10);
        assert_eq!(store.get(""), Err(Error::EmptyKey));
        assert_eq!(store.set("", [0]), Err(Error::EmptyKey));
        assert_eq!(
            store.set_with_options(
                "",
                [0],
                WriteOptions {
                    ttl_ms: Some(0),
                    only_if_absent: true,
                    only_if_present: true,
                    expected_version: Some(9),
                },
            ),
            Err(Error::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(Error::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(Error::EmptyKey));
        assert!(store.scan_prefix("", None).is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expires_at_the_boundary_and_restarts_versions() {
        let (mut store, clock) = store_at(10);
        assert_eq!(
            store.set_with_options("key", [1], ttl(5)),
            Ok(WriteMetadata {
                version: 1,
                expires_at_ms: Some(15),
            })
        );
        assert_eq!(clock.advance(4), 14);
        assert_eq!(store.now_ms(), 14);
        assert_eq!(store.get("key").unwrap().unwrap().version, 1);
        assert_eq!(store.len(), 1);

        clock.set(15);
        assert_eq!(store.get("key"), Ok(None));
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
        assert_eq!(store.delete("key"), Ok(false));
        assert_eq!(store.set("key", [2]).unwrap().version, 1);
    }

    #[test]
    fn handles_zero_ttl_saturation_and_removing_a_ttl_on_overwrite() {
        let (mut store, clock) = store_at(u64::MAX - 5);
        let permanent = store.set_with_options("permanent", [0], ttl(1)).unwrap();
        assert_eq!(permanent.expires_at_ms, Some(u64::MAX - 4));
        assert_eq!(
            store.set("permanent", [1]).unwrap(),
            WriteMetadata {
                version: 2,
                expires_at_ms: None,
            }
        );
        assert_eq!(
            store
                .set_with_options("zero", [0], ttl(0))
                .unwrap()
                .expires_at_ms,
            Some(u64::MAX - 5)
        );
        assert_eq!(store.get("zero"), Ok(None));
        assert_eq!(
            store
                .set_with_options("saturated", [0], ttl(10))
                .unwrap()
                .expires_at_ms,
            Some(u64::MAX)
        );
        assert!(store.get("saturated").unwrap().is_some());

        assert_eq!(clock.advance(10), u64::MAX);
        assert_eq!(store.get("saturated"), Ok(None));
        assert_eq!(keys(store.scan_prefix("", None)), ["permanent"]);
    }

    #[test]
    fn cleanup_removes_expired_base_entries() {
        let (mut store, clock) = store_at(10);
        store.set_with_options("expired", [], ttl(2)).unwrap();
        store.set_with_options("later", [], ttl(3)).unwrap();
        clock.set(12);

        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.cleanup_expired(), 0);
        clock.set(10);
        assert_eq!(store.get("expired"), Ok(None));
        assert_eq!(keys(store.scan_prefix("", None)), ["later"]);
    }

    #[test]
    fn cleanup_is_local_and_keeps_an_outer_entry_shadowed() {
        let (mut store, clock) = store_at(10);
        store.set("shadow", [1]).unwrap();
        store.set_with_options("base", [], ttl(1)).unwrap();
        store.begin();
        store.set_with_options("parent", [], ttl(1)).unwrap();
        store.begin();
        store.set_with_options("shadow", [2], ttl(1)).unwrap();
        clock.set(11);

        assert_eq!(store.get("shadow"), Ok(None));
        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.cleanup_expired(), 1);
        assert_eq!(store.cleanup_expired(), 0);
        assert_eq!(store.get("shadow"), Ok(None));
        store.commit().unwrap();

        assert_eq!(store.cleanup_expired(), 1);
        assert!(store.is_empty());
        clock.set(10);
        assert_eq!(keys(store.scan_prefix("", None)), ["base"]);
        store.rollback().unwrap();
        assert_eq!(store.get("shadow").unwrap().unwrap().value, [1]);

        clock.set(11);
        assert_eq!(store.cleanup_expired(), 1);
    }
}

mod conditions {
    use super::*;

    #[test]
    fn checks_combined_write_conditions_in_order_and_preserves_state_on_failure() {
        let (mut store, clock) = store_at(10);
        let combined = WriteOptions {
            ttl_ms: Some(3),
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(8),
        };
        let missing = Error::KeyNotFound { key: "k".into() };
        assert_eq!(
            store.set_with_options("k", [9], combined),
            Err(missing.clone())
        );
        assert_eq!(store.get("k"), Ok(None));

        store.set_with_options("k", [1], ttl(5)).unwrap();
        let original = store.get("k").unwrap().cloned();
        assert_eq!(
            store.set_with_options("k", [9], combined),
            Err(Error::KeyAlreadyExists { key: "k".into() })
        );
        let present = WriteOptions {
            only_if_absent: false,
            ..combined
        };
        assert_eq!(
            store.set_with_options("k", [9], present),
            Err(Error::VersionMismatch {
                key: "k".into(),
                expected: 8,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("k").unwrap(), original.as_ref());

        clock.set(15);
        assert_eq!(store.set_with_options("k", [9], present), Err(missing));
        assert_eq!(
            store.set_with_options(
                "k",
                [9],
                WriteOptions {
                    only_if_present: false,
                    ..combined
                },
            ),
            Err(Error::VersionMismatch {
                key: "k".into(),
                expected: 8,
                actual: None,
            })
        );
        clock.set(14);
        assert_eq!(store.get("k").unwrap(), original.as_ref());
    }

    #[test]
    fn writes_when_conditions_succeed() {
        let (mut store, clock) = store_at(10);
        let create = WriteOptions {
            only_if_absent: true,
            ..ttl(1)
        };
        let update = WriteOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..ttl(2)
        };
        assert_eq!(store.set_with_options("k", [1], create).unwrap().version, 1);
        assert_eq!(
            store.set_with_options("k", [2], update),
            Ok(WriteMetadata {
                version: 2,
                expires_at_ms: Some(12),
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, [2]);

        clock.set(12);
        assert_eq!(store.set_with_options("k", [3], create).unwrap().version, 1);
    }

    #[test]
    fn deletes_only_the_matching_live_version() {
        let (mut store, clock) = store_at(10);
        let absent = Error::VersionMismatch {
            key: "k".into(),
            expected: 1,
            actual: None,
        };
        assert_eq!(store.delete_if_version("k", 1), Err(absent.clone()));
        store.set_with_options("k", [1], ttl(1)).unwrap();
        assert_eq!(
            store.delete_if_version("k", 2),
            Err(Error::VersionMismatch {
                key: "k".into(),
                expected: 2,
                actual: Some(1),
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, [1]);
        clock.set(11);
        assert_eq!(store.delete_if_version("k", 1), Err(absent));
        assert_eq!(store.cleanup_expired(), 1);

        store.set("k", [2]).unwrap();
        assert_eq!(store.delete_if_version("k", 1), Ok(true));
        assert_eq!(store.get("k"), Ok(None));
    }
}

mod scans {
    use super::*;

    #[test]
    fn orders_live_keys_and_applies_prefix_and_limit_after_shadowing() {
        let (mut store, clock) = store_at(10);
        for key in ["é", "b", "aa", "ab", "a"] {
            store.set(key, [1]).unwrap();
        }
        store.set_with_options("ac", [1], ttl(1)).unwrap();
        clock.set(11);

        store.begin();
        store.delete("a").unwrap();
        store.set("ab", [2]).unwrap();
        store.set("aaa", [3]).unwrap();
        store.begin();
        store.set_with_options("b", [9], ttl(0)).unwrap();
        store.set("az", [4]).unwrap();

        assert_eq!(
            keys(store.scan_prefix("", None)),
            ["aa", "aaa", "ab", "az", "é"]
        );
        assert_eq!(
            keys(store.scan_prefix("a", None)),
            ["aa", "aaa", "ab", "az"]
        );
        assert_eq!(keys(store.scan_prefix("a", Some(2))), ["aa", "aaa"]);
        assert_eq!(keys(store.scan_prefix("é", Some(9))), ["é"]);
        assert!(store.scan_prefix("a", Some(0)).is_empty());
        assert!(store.scan_prefix("z", None).is_empty());
        assert_eq!(store.scan_prefix("ab", None)[0].value, [2]);
        assert_eq!(store.len(), 5);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn rolls_back_parent_after_child_commit() {
        let (mut store, _) = store_at(10);
        store.set("base", [1]).unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        store.set("base", [2]).unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("base").unwrap().unwrap().version, 2);
        assert_eq!(store.delete_if_version("base", 2), Ok(true));
        store.set("child", [3]).unwrap();
        store.commit().unwrap();

        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("base"), Ok(None));
        assert_eq!(keys(store.scan_prefix("", None)), ["child"]);
        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("base").unwrap().unwrap().value, [1]);
        assert_eq!(store.get("child"), Ok(None));
    }

    #[test]
    fn rolls_back_only_the_innermost_scope_and_commits_the_rest() {
        let (mut store, _) = store_at(10);
        store.begin();
        store.set("outer", [1]).unwrap();
        store.begin();
        store.set("middle", [2]).unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 3);
        assert_eq!(store.delete("outer"), Ok(true));
        assert_eq!(store.set("outer", [3]).unwrap().version, 1);
        store.delete("middle").unwrap();
        assert_eq!(store.get("middle"), Ok(None));

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 2);
        assert_eq!(store.get("outer").unwrap().unwrap().value, [1]);
        store.commit().unwrap();
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(keys(store.scan_prefix("", None)), ["middle", "outer"]);
    }

    #[test]
    fn fully_commits_three_levels_of_writes_and_deletes() {
        let (mut store, _) = store_at(10);
        store.set("gone", [0]).unwrap();
        store.begin();
        store.set("new", [1]).unwrap();
        store.begin();
        store.set("new", [2]).unwrap();
        store.begin();
        store.delete("gone").unwrap();
        assert_eq!(
            store
                .set_with_options(
                    "new",
                    [3],
                    WriteOptions {
                        expected_version: Some(2),
                        ..WriteOptions::default()
                    }
                )
                .unwrap()
                .version,
            3
        );
        for depth in (0..3).rev() {
            store.commit().unwrap();
            assert_eq!(store.transaction_depth(), depth);
        }

        assert_eq!(store.get("gone"), Ok(None));
        assert_eq!(store.get("new").unwrap().unwrap().value, [3]);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn rejects_commit_and_rollback_without_a_transaction() {
        let (mut store, _) = store_at(10);
        assert_eq!(store.commit(), Err(Error::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(Error::NoActiveTransaction));
        assert_eq!(store.transaction_depth(), 0);
    }
}

mod diagnostics {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn reports_epoch_milliseconds_from_the_system_clock() {
        let now = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_or(0, |elapsed| elapsed.as_millis())
        };
        let before = now();
        let value = u128::from(KvStore::new().now_ms());
        let after = now();
        assert!((before.min(after)..=before.max(after)).contains(&value));
    }

    #[test]
    fn formats_structured_errors_for_readers() {
        let cases = [
            (Error::EmptyKey, "key must not be empty"),
            (Error::NoActiveTransaction, "no active transaction"),
            (
                Error::KeyAlreadyExists { key: "k".into() },
                "key \"k\" already exists",
            ),
            (
                Error::KeyNotFound { key: "k".into() },
                "key \"k\" not found",
            ),
            (
                Error::VersionMismatch {
                    key: "k".into(),
                    expected: 2,
                    actual: Some(1),
                },
                "version mismatch for key \"k\": expected 2, found 1",
            ),
            (
                Error::VersionMismatch {
                    key: "k".into(),
                    expected: 2,
                    actual: None,
                },
                "version mismatch for key \"k\": expected 2, but the key is absent",
            ),
        ];
        for (error, message) in cases {
            let error: &dyn std::error::Error = &error;
            assert_eq!(error.to_string(), message);
        }
    }
}
