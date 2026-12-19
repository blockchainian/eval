use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};
use StoreError::*;

fn new_store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(100))
}

fn with_ttl(ms: u64) -> SetOptions {
    SetOptions {
        ttl_ms: Some(ms),
        ..Default::default()
    }
}

fn expect_version(version: u64) -> SetOptions {
    SetOptions {
        expected_version: Some(version),
        ..Default::default()
    }
}

mod basic {
    use super::*;

    #[test]
    fn tracks_versions_per_key_and_returns_owned_bytes() {
        let mut store = new_store();
        assert!(store.is_empty());
        assert_eq!(store.get("a"), Ok(None));
        let first = store.set("a", vec![], Default::default()).unwrap();
        assert_eq!(first.version, 1);
        assert_eq!(store.get("a").unwrap().unwrap().value, Vec::<u8>::new());

        let bytes = vec![0, 255, 128];
        let second = store.set("a", bytes.clone(), Default::default()).unwrap();
        assert_eq!(second.version, 2);
        assert_eq!(second.expires_at_ms, None);
        let entry = Entry {
            key: "a".into(),
            value: bytes,
            meta: second,
        };
        assert_eq!(store.get("a"), Ok(Some(entry)));
        assert_eq!(
            store.set("b", vec![], Default::default()),
            Ok(first.clone())
        );
        assert_eq!(store.len(), 2);

        assert_eq!(store.delete("a"), Ok(true));
        assert_eq!(store.delete("a"), Ok(false));
        assert_eq!(store.delete("b"), Ok(true));
        assert!(store.is_empty());
        assert_eq!(store.set("a", vec![], Default::default()), Ok(first));
    }

    #[test]
    fn rejects_empty_keys_before_conditions() {
        let mut store = new_store();
        assert_eq!(store.get(""), Err(EmptyKey));
        assert_eq!(store.set("", vec![], expect_version(1)), Err(EmptyKey));
        assert_eq!(store.delete(""), Err(EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(EmptyKey));
        assert!(store.scan_prefix("", None).is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn hides_entries_at_the_deadline_and_purges_once() {
        let mut store = new_store();
        let meta = store.set("a", vec![1], with_ttl(10)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(110));
        store.set("b", vec![], with_ttl(0)).unwrap();
        assert_eq!(store.get("b"), Ok(None));
        store.clock().advance(9);
        assert_eq!(store.len(), 1);
        assert_eq!(store.get("a").unwrap().unwrap().meta, meta);

        store.clock().advance(1);
        assert_eq!(store.get("a"), Ok(None));
        assert!(store.is_empty());
        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.delete("a"), Ok(false));
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        store.clock().set(99);
        assert!(store.is_empty());
    }

    #[test]
    fn saturates_deadlines_and_clock_without_expiring_permanent_entries() {
        let mut store = new_store();
        let meta = store.set("a", vec![], with_ttl(u64::MAX)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        store.set("b", vec![], with_ttl(1)).unwrap();
        store.set("b", vec![], Default::default()).unwrap();
        assert_eq!(store.len(), 2);

        store.clock().advance(u64::MAX);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("b").unwrap().unwrap().meta.expires_at_ms, None);
    }

    #[test]
    fn purges_only_the_innermost_layer() {
        let mut store = new_store();
        store.set("base", vec![], with_ttl(1)).unwrap();
        store.set("live", vec![1], Default::default()).unwrap();
        store.begin();
        store.set("outer", vec![], with_ttl(1)).unwrap();
        store.begin();
        store.set("live", vec![2], with_ttl(1)).unwrap();
        store.clock().advance(1);
        assert!(store.is_empty());
        assert_eq!(store.get("live"), Ok(None));
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("live").unwrap().unwrap().value, vec![1]);
        assert_eq!(store.purge_expired(), 0);

        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
    }
}

mod conditions {
    use super::*;

    #[test]
    fn checks_presence_before_version_and_preserves_failed_writes() {
        let mut store = new_store();
        let absent = SetOptions {
            only_if_absent: true,
            ..Default::default()
        };
        let present = SetOptions {
            only_if_present: true,
            ..expect_version(1)
        };
        let both = SetOptions {
            only_if_absent: true,
            ..present.clone()
        };
        let missing = KeyNotFound { key: "k".into() };
        let exists = KeyAlreadyExists { key: "k".into() };
        assert_eq!(store.set("k", vec![], both.clone()), Err(missing.clone()));
        assert_eq!(
            store.set("k", vec![], present.clone()),
            Err(missing.clone())
        );
        store.set("k", vec![1], absent.clone()).unwrap();
        let updated = store.set("k", vec![2], present).unwrap();
        assert_eq!(updated.version, 2);
        let before = store.get("k").unwrap();
        assert_eq!(store.set("k", vec![], both.clone()), Err(exists.clone()));
        assert_eq!(store.set("k", vec![], absent.clone()), Err(exists));
        assert_eq!(store.get("k"), Ok(before));

        store.set("k", vec![], with_ttl(0)).unwrap();
        assert_eq!(store.set("k", vec![], both), Err(missing));
        assert_eq!(store.set("k", vec![], absent).unwrap().version, 1);
    }

    #[test]
    fn reports_actual_versions_for_writes_and_deletes() {
        let mut store = new_store();
        for actual in [None, Some(1), None] {
            let error = VersionMismatch {
                key: "k".into(),
                expected: 2,
                actual,
            };
            let before = store.get("k").unwrap();
            assert_eq!(
                store.set("k", vec![], expect_version(2)),
                Err(error.clone())
            );
            assert_eq!(store.delete_if_version("k", 2), Err(error));
            assert_eq!(store.get("k"), Ok(before));

            store.set("k", vec![1], with_ttl(5)).unwrap();
            if actual.is_some() {
                store.clock().advance(5);
            }
        }

        assert_eq!(store.delete_if_version("k", 1), Ok(true));
        assert!(store.is_empty());
    }
}

mod scans {
    use super::*;

    #[test]
    fn orders_visible_keys_and_limits_after_filtering() {
        let mut store = new_store();
        for key in ["z", "aé", "ab", "a", "A"] {
            store.set(key, vec![1], Default::default()).unwrap();
        }
        store.begin();
        store.delete("a").unwrap();
        store.set("aa", vec![], with_ttl(0)).unwrap();
        store.set("ab", vec![2], expect_version(1)).unwrap();
        store.begin();
        store.set("ac", vec![3], Default::default()).unwrap();

        let entries = store.scan_prefix("", None);
        let keys: Vec<_> = entries.iter().map(|e| e.key.as_str()).collect();
        assert_eq!(keys, ["A", "ab", "ac", "aé", "z"]);
        assert_eq!(store.len(), keys.len());
        assert_eq!(entries[1].value, vec![2]);
        assert_eq!(entries[1].meta.version, 2);
        assert_eq!(entries[2].value, vec![3]);
        assert_eq!(store.scan_prefix("a", None), entries[1..4]);
        assert_eq!(store.scan_prefix("a", Some(2)), entries[1..3]);
        assert!(store.scan_prefix("", Some(0)).is_empty());
        assert!(store.scan_prefix("missing", None).is_empty());
    }
}

mod transactions {
    use super::*;

    #[test]
    fn rollback_restores_base_and_commit_keeps_the_recreated_key() {
        let mut store = new_store();
        store.set("a", vec![1], Default::default()).unwrap();
        store.set("a", vec![2], Default::default()).unwrap();
        let original = store.get("a").unwrap();

        store.begin();
        assert_eq!(store.delete_if_version("a", 2), Ok(true));
        assert_eq!(store.purge_expired(), 0);
        assert!(store.is_empty());
        store.rollback().unwrap();
        assert_eq!(store.get("a"), Ok(original));

        store.begin();
        store.delete("a").unwrap();
        let options = SetOptions {
            only_if_absent: true,
            ..Default::default()
        };
        assert_eq!(store.set("a", vec![3], options).unwrap().version, 1);
        store.commit().unwrap();
        assert_eq!(store.get("a").unwrap().unwrap().value, vec![3]);
        assert_eq!(store.delete_if_version("a", 1), Ok(true));
    }

    #[test]
    fn rejects_closing_without_a_transaction() {
        let mut store = new_store();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.commit(), Err(NoActiveTransaction));
        assert_eq!(store.rollback(), Err(NoActiveTransaction));
    }

    #[test]
    fn outer_rollback_discards_inner_commits() {
        let mut store = new_store();
        store.set("a", vec![1], Default::default()).unwrap();
        let original = store.scan_prefix("", None);
        store.begin();
        store.set("a", vec![2], expect_version(1)).unwrap();
        assert_eq!(store.get("a").unwrap().unwrap().value, vec![2]);
        store.begin();
        assert_eq!(store.tx_depth(), 2);
        assert_eq!(store.delete_if_version("a", 2), Ok(true));
        assert_eq!(store.delete("a"), Ok(false));
        assert!(store.is_empty());
        store.set("b", vec![3], Default::default()).unwrap();
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.get("b").unwrap().unwrap().value, vec![3]);

        store.rollback().unwrap();
        assert_eq!(store.scan_prefix("", None), original);
        assert_eq!(store.tx_depth(), 0);
    }

    #[test]
    fn inner_rollback_restores_parent_delete() {
        let mut store = new_store();
        store.set("a", vec![1], Default::default()).unwrap();
        store.begin();
        store.delete("a").unwrap();
        store.begin();
        let meta = store.set("a", vec![2], Default::default()).unwrap();
        assert_eq!(meta.version, 1);
        store.rollback().unwrap();
        assert!(store.is_empty());
        store.commit().unwrap();
        assert_eq!(store.get("a"), Ok(None));
    }

    #[test]
    fn commits_three_levels_without_recalculating_metadata() {
        let mut store = new_store();
        store.set("b", vec![], Default::default()).unwrap();
        for depth in 1..=3 {
            store.begin();
            assert_eq!(store.tx_depth(), depth);
            store.set("a", vec![depth as u8], with_ttl(5)).unwrap();
        }
        store.delete("b").unwrap();
        store.clock().advance(4);
        let expected = Entry {
            key: "a".into(),
            value: vec![3],
            meta: EntryMeta {
                version: 3,
                expires_at_ms: Some(105),
            },
        };
        for depth in (0..3).rev() {
            store.commit().unwrap();
            assert_eq!(store.tx_depth(), depth);
            assert_eq!(store.scan_prefix("", None), std::slice::from_ref(&expected));
        }
        store.clock().advance(1);
        assert!(store.is_empty());
    }
}

mod support {
    use super::*;

    #[test]
    fn reads_unix_milliseconds() {
        use std::time::{SystemTime, UNIX_EPOCH};

        let now = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        };
        let before = now();
        let timestamp = u128::from(SystemClock.now_ms());
        assert!((before..=now()).contains(&timestamp));
    }

    #[test]
    fn displays_errors_with_context() {
        let errors: Vec<Box<dyn std::error::Error>> = vec![
            Box::new(EmptyKey),
            Box::new(NoActiveTransaction),
            Box::new(KeyAlreadyExists { key: "item".into() }),
            Box::new(KeyNotFound { key: "item".into() }),
            Box::new(VersionMismatch {
                key: "item".into(),
                expected: 17,
                actual: Some(23),
            }),
        ];
        let messages: Vec<_> = errors.iter().map(ToString::to_string).collect();
        assert!(messages.iter().all(|s| !s.trim().is_empty()));
        assert!(messages[2..].iter().all(|s| s.contains("item")));
        assert!(messages[4].contains("17"));
        assert!(messages[4].contains("23"));
    }
}
