use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};
use StoreError::*;

fn store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(100))
}

fn ttl(ms: u64) -> SetOptions {
    SetOptions {
        ttl_ms: Some(ms),
        ..Default::default()
    }
}

mod basic {
    use super::*;

    #[test]
    fn versions_follow_live_keys() {
        let mut db = store();
        assert!(db.is_empty());
        let meta = db.set("a", vec![0, 255], ttl(1)).unwrap();
        assert_eq!(meta.version, 1);
        let entry = Entry {
            key: "a".into(),
            value: vec![0, 255],
            meta,
        };
        assert_eq!(db.get("a"), Ok(Some(entry)));

        let updated = db.set("a", vec![], SetOptions::default()).unwrap();
        assert_eq!(updated.version, 2);
        assert_eq!(updated.expires_at_ms, None);
        assert_eq!(db.len(), 1);
        assert_eq!(db.delete("a"), Ok(true));
        assert_eq!(db.delete("a"), Ok(false));
        assert_eq!(db.get("a"), Ok(None));
        let recreated = db.set("a", vec![], ttl(5)).unwrap();
        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn empty_keys_fail_before_conditions() {
        let mut db = store();
        let options = SetOptions {
            only_if_present: true,
            ..Default::default()
        };
        assert_eq!(db.get(""), Err(EmptyKey));
        assert_eq!(db.set("", vec![], options), Err(EmptyKey));
        assert_eq!(db.delete(""), Err(EmptyKey));
        assert_eq!(db.delete_if_version("", 1), Err(EmptyKey));
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expires_at_deadline_and_restarts_versioning() {
        let mut db = store();
        let meta = db.set("k", vec![1], ttl(10)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(110));
        db.clock().advance(9);
        assert!(db.get("k").unwrap().is_some());
        db.clock().advance(1);
        assert_eq!(db.get("k"), Ok(None));
        assert_eq!(db.len(), 0);
        assert!(db.is_empty());
        assert_eq!(db.delete("k"), Ok(false));
        let recreated = db.set("k", vec![2], ttl(0)).unwrap();
        assert_eq!(recreated.version, 1);
        assert_eq!(recreated.expires_at_ms, Some(110));
        assert_eq!(db.get("k"), Ok(None));
        assert_eq!(db.purge_expired(), 1);
        db.clock().set(109);
        assert_eq!(db.get("k"), Ok(None));
    }

    #[test]
    fn clock_and_deadlines_saturate() {
        let mut db = store();
        let meta = db.set("k", vec![], ttl(u64::MAX)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        db.clock().advance(u64::MAX);
        assert_eq!(db.clock().now_ms(), u64::MAX);
        assert_eq!(db.get("k"), Ok(None));
    }

    #[test]
    fn purge_touches_only_the_current_layer() {
        let mut db = store();
        db.set("base", vec![], ttl(0)).unwrap();
        db.begin();
        db.set("outer", vec![], ttl(0)).unwrap();
        db.set("shared", vec![1], ttl(10)).unwrap();
        db.begin();
        db.set("shared", vec![2], ttl(0)).unwrap();
        db.set("live", vec![], ttl(1)).unwrap();
        assert_eq!(db.get("shared"), Ok(None));
        assert_eq!(db.purge_expired(), 1);
        assert_eq!(db.get("shared").unwrap().unwrap().value, [1]);
        assert_eq!(db.purge_expired(), 0);
        db.commit().unwrap();
        assert_eq!(db.purge_expired(), 1);
        db.commit().unwrap();
        assert_eq!(db.purge_expired(), 1);
        assert_eq!(db.len(), 2);
    }
}

mod conditions {
    use super::*;

    fn expected(version: u64) -> SetOptions {
        SetOptions {
            expected_version: Some(version),
            ..Default::default()
        }
    }

    fn mismatch(actual: Option<u64>) -> StoreError {
        VersionMismatch {
            key: "k".into(),
            expected: 2,
            actual,
        }
    }

    #[test]
    fn presence_checks_precede_version_checks() {
        let mut db = store();
        let both = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            ..expected(2)
        };
        let missing = KeyNotFound { key: "k".into() };
        let exists = KeyAlreadyExists { key: "k".into() };
        assert_eq!(db.set("k", vec![], both.clone()), Err(missing));
        db.set("k", vec![1], ttl(1)).unwrap();
        assert_eq!(db.set("k", vec![], both), Err(exists));
    }

    #[test]
    fn absent_and_expired_keys_accept_only_creation() {
        let mut db = store();
        let create = SetOptions {
            only_if_absent: true,
            ..ttl(1)
        };
        let update = SetOptions {
            only_if_present: true,
            ..Default::default()
        };
        for _ in 0..2 {
            let missing = KeyNotFound { key: "k".into() };
            assert_eq!(db.set("k", vec![], update.clone()), Err(missing));
            assert_eq!(db.set("k", vec![], expected(2)), Err(mismatch(None)));
            assert_eq!(db.delete_if_version("k", 2), Err(mismatch(None)));
            let meta = db.set("k", vec![1], create.clone()).unwrap();
            assert_eq!(meta.version, 1);
            db.clock().advance(1);
        }
    }

    #[test]
    fn failed_conditions_preserve_the_live_entry() {
        let mut db = store();
        db.set("k", vec![1], ttl(10)).unwrap();
        let original = db.get("k").unwrap();
        let create = SetOptions {
            only_if_absent: true,
            ..Default::default()
        };
        let exists = KeyAlreadyExists { key: "k".into() };
        assert_eq!(db.set("k", vec![], create), Err(exists));
        assert_eq!(db.set("k", vec![], expected(2)), Err(mismatch(Some(1))));
        assert_eq!(db.delete_if_version("k", 2), Err(mismatch(Some(1))));
        assert_eq!(db.get("k").unwrap(), original);

        let update = SetOptions {
            only_if_present: true,
            ..expected(1)
        };
        let meta = db.set("k", vec![2], update).unwrap();
        assert_eq!(meta.version, 2);
        assert_eq!(db.delete_if_version("k", 2), Ok(true));
        assert!(db.is_empty());
    }
}

mod transactions {
    use super::*;

    #[test]
    fn empty_stack_rejects_commit_and_rollback() {
        let mut db = store();
        assert_eq!(db.commit(), Err(NoActiveTransaction));
        assert_eq!(db.rollback(), Err(NoActiveTransaction));
        assert_eq!(db.tx_depth(), 0);
    }

    #[test]
    fn inner_commit_can_be_rolled_back_by_parent() {
        let mut db = store();
        db.set("a", vec![1], ttl(10)).unwrap();
        db.begin();
        db.set("a", vec![2], ttl(10)).unwrap();
        db.begin();
        assert_eq!(db.tx_depth(), 2);
        assert_eq!(db.delete_if_version("a", 2), Ok(true));
        db.set("b", vec![3], ttl(10)).unwrap();
        db.commit().unwrap();
        assert_eq!(db.tx_depth(), 1);
        assert_eq!(db.get("a"), Ok(None));
        assert_eq!(db.get("b").unwrap().unwrap().value, [3]);
        db.rollback().unwrap();
        assert_eq!(db.get("a").unwrap().unwrap().value, [1]);
        assert_eq!(db.get("b"), Ok(None));
    }

    #[test]
    fn inner_rollback_restores_parent_deletion() {
        let mut db = store();
        db.set("k", vec![1], ttl(10)).unwrap();
        db.begin();
        assert_eq!(db.delete("k"), Ok(true));
        db.begin();
        let meta = db.set("k", vec![2], ttl(10)).unwrap();
        assert_eq!(meta.version, 1);
        db.rollback().unwrap();
        assert!(db.is_empty());
        db.commit().unwrap();
        assert_eq!(db.get("k"), Ok(None));
    }

    #[test]
    fn ordered_scans_track_nested_changes_through_commit() {
        let mut db = store();
        for key in ["b", "ab", "aa", "a"] {
            db.set(key, vec![1], ttl(10)).unwrap();
        }
        db.begin();
        db.delete("aa").unwrap();
        db.begin();
        db.set("a", vec![0], ttl(0)).unwrap();
        db.set("ac", vec![3], ttl(10)).unwrap();
        db.begin();
        db.set("ab", vec![2], ttl(10)).unwrap();
        assert_eq!(db.tx_depth(), 3);

        let expected =
            [("ab", 2, 2), ("ac", 3, 1), ("b", 1, 1)].map(|(key, byte, version)| Entry {
                key: key.into(),
                value: vec![byte],
                meta: EntryMeta {
                    version,
                    expires_at_ms: Some(110),
                },
            });
        assert_eq!(db.len(), 3);
        assert!(db.scan_prefix("", Some(0)).is_empty());
        assert_eq!(db.scan_prefix("a", Some(1)), expected[..1]);
        assert_eq!(db.scan_prefix("a", None), expected[..2]);
        assert_eq!(db.scan_prefix("", None), expected);
        for depth in (0..3).rev() {
            db.commit().unwrap();
            assert_eq!(db.tx_depth(), depth);
            assert_eq!(db.scan_prefix("", None), expected);
        }
    }
}

mod diagnostics {
    use super::*;

    #[test]
    fn system_clock_reports_epoch_milliseconds() {
        use std::time::{SystemTime, UNIX_EPOCH};

        let epoch_ms = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        };
        let before = epoch_ms();
        let now = SystemClock.now_ms() as u128;
        assert!((before..=epoch_ms()).contains(&now));
    }

    #[test]
    fn version_error_identifies_key_and_versions() {
        let error = VersionMismatch {
            key: "profile".into(),
            expected: 42,
            actual: Some(17),
        };
        let message = error.to_string();
        for detail in ["profile", "42", "17"] {
            assert!(message.contains(detail), "{message}");
        }
    }
}
