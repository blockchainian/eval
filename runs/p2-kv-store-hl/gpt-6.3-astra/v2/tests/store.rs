use p2_kv_store::*;

fn expire_after(ms: u64) -> WriteOptions {
    WriteOptions {
        ttl_ms: Some(ms),
        ..Default::default()
    }
}

mod entries {
    use super::*;

    #[test]
    fn track_values_and_versions_independently() {
        let mut store = Store::new();
        assert!(store.is_empty());
        assert_eq!(store.get("é").unwrap(), None);

        let bytes = [0, 255, 1];
        let meta = store.put("é", bytes).unwrap();
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, None);
        assert_eq!(
            store.get("é").unwrap().unwrap(),
            Entry {
                key: "é".into(),
                value: bytes.to_vec(),
                version: 1,
                expires_at_ms: None,
            }
        );
        assert_eq!(store.put("é", []).unwrap().version, 2);
        assert!(store.get("é").unwrap().unwrap().value.is_empty());
        assert_eq!(store.put(" ", bytes).unwrap().version, 1);
        assert_eq!(store.len(), 2);

        assert!(store.delete("é").unwrap());
        assert!(!store.delete("é").unwrap());
        assert_eq!(store.len(), 1);
        assert_eq!(store.put("é", bytes).unwrap().version, 1);
    }

    #[test]
    fn reject_empty_keys_before_checking_conditions() {
        let mut store = Store::new();
        let options = WriteOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..Default::default()
        };
        assert_eq!(store.get(""), Err(Error::EmptyKey));
        assert_eq!(store.put("", []), Err(Error::EmptyKey));
        assert_eq!(
            store.put_with_options("", [], options),
            Err(Error::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(Error::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(Error::EmptyKey));
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn hide_at_deadline_and_purge_only_expired_entries() {
        let mut store = Store::with_clock(ManualClock::new(100));
        let meta = store.put_with_options("a", [], expire_after(5)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(105));
        store.put_with_options("b", [], expire_after(0)).unwrap();

        let view = &store;
        assert_eq!(view.get("b").unwrap(), None);
        view.clock().advance(4);
        assert_eq!(view.len(), 1);
        assert_eq!(view.get("a").unwrap().unwrap().expires_at_ms, Some(105));
        view.clock().advance(1);
        assert!(view.is_empty());
        assert_eq!(view.get("a").unwrap(), None);
        assert!(!store.delete("a").unwrap());

        store.put("c", []).unwrap();
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        store.clock().set(100);
        assert_eq!(store.len(), 1);
        assert!(store.get("c").unwrap().is_some());
    }

    #[test]
    fn saturate_deadlines_and_clock_and_clear_ttl_on_overwrite() {
        let mut store = Store::with_clock(ManualClock::new(u64::MAX - 1));
        for key in ["a", "b"] {
            let meta = store.put_with_options(key, [], expire_after(10)).unwrap();
            assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        }
        assert_eq!(store.put("b", []).unwrap().expires_at_ms, None);
        store.clock().advance(10);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert_eq!(store.get("a").unwrap(), None);
        assert_eq!(store.get("b").unwrap().unwrap().version, 2);
    }

    #[test]
    fn purge_shadows_outer_values_until_rollback_or_commit() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.put("key", b"base").unwrap();
        for commit in [false, true] {
            store.begin();
            store.put("key", b"outer").unwrap();
            store.begin();
            store.put_with_options("key", [], expire_after(0)).unwrap();
            assert!(store.is_empty());
            assert_eq!(store.purge_expired(), 1);
            assert_eq!(store.purge_expired(), 0);
            assert_eq!(store.get("key").unwrap(), None);
            assert!(store.scan_prefix("", None).is_empty());
            store.commit().unwrap();
            assert!(store.is_empty());

            if commit {
                store.commit().unwrap();
                assert!(store.is_empty());
            } else {
                store.rollback().unwrap();
                assert_eq!(store.get("key").unwrap().unwrap().value, b"base");
            }
        }
    }
}

mod conditions {
    use super::*;

    fn mismatch(actual: Option<u64>) -> Error {
        Error::VersionMismatch {
            key: "k".into(),
            expected: 2,
            actual,
        }
    }

    #[test]
    fn check_preconditions_in_order_without_mutating_on_failure() {
        for (exists, expired) in [(false, false), (true, false), (true, true)] {
            let mut store = Store::with_clock(ManualClock::new(10));
            if exists {
                store
                    .put_with_options("k", b"old", expire_after(5))
                    .unwrap();
            }
            if expired {
                store.clock().advance(5);
            }

            let live = exists && !expired;
            let before = store.get("k").unwrap();
            for (absent, present, version) in [
                (true, true, Some(2)),
                (true, false, Some(2)),
                (false, true, Some(2)),
                (false, false, Some(2)),
                (live, !live, None),
            ] {
                let expected = if live && absent {
                    Error::KeyAlreadyExists("k".into())
                } else if !live && present {
                    Error::KeyNotFound("k".into())
                } else {
                    mismatch(live.then_some(1))
                };
                let options = WriteOptions {
                    only_if_absent: absent,
                    only_if_present: present,
                    expected_version: version,
                    ttl_ms: Some(99),
                };
                assert_eq!(store.put_with_options("k", [], options), Err(expected));
                assert_eq!(store.get("k").unwrap(), before);
            }

            assert_eq!(
                store.delete_if_version("k", 2),
                Err(mismatch(live.then_some(1)))
            );
            assert_eq!(store.get("k").unwrap(), before);
            let options = WriteOptions {
                only_if_absent: !live,
                only_if_present: live,
                expected_version: live.then_some(1),
                ttl_ms: Some(9),
            };
            let meta = store.put_with_options("k", b"new", options).unwrap();
            assert_eq!(meta.version, if live { 2 } else { 1 });
            assert_eq!(meta.expires_at_ms, Some(store.clock().now_ms() + 9));
            assert!(store.delete_if_version("k", meta.version).unwrap());
            assert!(store.is_empty());
        }
    }
}

mod transactions {
    use super::*;

    #[test]
    fn scan_the_visible_view_in_key_order_before_limiting() {
        let mut store = Store::with_clock(ManualClock::new(0));
        for key in ["q", "p3", "p1", "p", "p0", "a"] {
            store.put(key, []).unwrap();
        }
        store.begin();
        assert!(store.delete("p").unwrap());
        store.put_with_options("p0", [], expire_after(0)).unwrap();
        store.put("p2", []).unwrap();
        store.begin();
        store.put("p1", b"updated").unwrap();
        store.put("pé", []).unwrap();

        let view = &store;
        let keys = |prefix, limit| {
            view.scan_prefix(prefix, limit)
                .into_iter()
                .map(|entry| entry.key)
                .collect::<Vec<_>>()
        };
        assert_eq!(keys("", None), ["a", "p1", "p2", "p3", "pé", "q"]);
        assert_eq!(keys("p", Some(2)), ["p1", "p2"]);
        assert_eq!(keys("p", Some(20)), ["p1", "p2", "p3", "pé"]);
        assert!(keys("", Some(0)).is_empty());
        assert!(keys("x", None).is_empty());
        assert_eq!(view.len(), 6);
        assert!(!view.is_empty());
        assert_eq!(view.transaction_depth(), 2);
        assert_eq!(view.scan_prefix("p", Some(1))[0].value, b"updated");
    }

    #[test]
    fn commit_inner_changes_only_to_parent() {
        let mut store = Store::new();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.commit(), Err(Error::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(Error::NoActiveTransaction));
        store.put("a", b"base").unwrap();
        store.begin();
        assert_eq!(store.transaction_depth(), 1);
        store.put("b", b"outer").unwrap();
        assert_eq!(store.get("b").unwrap().unwrap().value, b"outer");

        store.begin();
        assert!(store.delete_if_version("a", 1).unwrap());
        assert_eq!(store.get("a").unwrap(), None);
        assert_eq!(store.put("b", b"inner").unwrap().version, 2);
        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(store.get("a").unwrap(), None);
        assert_eq!(store.get("b").unwrap().unwrap().value, b"inner");

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("a").unwrap().unwrap().value, b"base");
        assert_eq!(store.get("b").unwrap(), None);
    }

    #[test]
    fn commit_or_discard_innermost_recreation() {
        for commit in [false, true] {
            let mut store = Store::new();
            store.put("a", []).unwrap();
            store.begin();
            store.put("b", []).unwrap();
            store.begin();
            assert!(store.delete("a").unwrap());
            store.begin();
            assert_eq!(store.transaction_depth(), 3);
            assert!(!store.delete("a").unwrap());
            assert_eq!(store.put("a", b"new").unwrap().version, 1);
            if commit {
                store.commit().unwrap();
            } else {
                store.rollback().unwrap();
            }

            for depth in (0..=2).rev() {
                assert_eq!(store.transaction_depth(), depth);
                assert_eq!(store.get("a").unwrap().is_some(), commit);
                assert!(store.get("b").unwrap().is_some());
                if depth > 0 {
                    store.commit().unwrap();
                }
            }
        }
    }
}

mod diagnostics {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn read_epoch_milliseconds_by_default() {
        let now = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_millis() as u64
        };
        let start = now();
        let timestamp = Store::new().clock().now_ms();
        assert!((start..=now()).contains(&timestamp));
    }

    #[test]
    fn describe_errors_with_context() {
        for (error, words) in [
            (Error::EmptyKey, vec!["key"]),
            (Error::NoActiveTransaction, vec!["transaction"]),
            (
                Error::KeyAlreadyExists("alpha".into()),
                vec!["alpha", "exist"],
            ),
            (Error::KeyNotFound("alpha".into()), vec!["alpha", "found"]),
            (
                Error::VersionMismatch {
                    key: "alpha".into(),
                    expected: 12,
                    actual: Some(34),
                },
                vec!["alpha", "version", "12", "34"],
            ),
        ] {
            let error: &dyn std::error::Error = &error;
            let message = error.to_string().to_lowercase();
            for word in words {
                assert!(message.contains(word), "{message}");
            }
        }
    }
}
