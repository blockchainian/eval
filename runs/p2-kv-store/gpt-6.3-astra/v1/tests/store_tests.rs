use p2_kv_store::{Clock, Entry, KvStore, ManualClock, SetOptions, StoreError, SystemClock};

fn store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(100))
}

fn ttl(ms: u64) -> SetOptions {
    SetOptions {
        ttl_ms: Some(ms),
        ..Default::default()
    }
}

fn mismatch(expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: "k".into(),
        expected,
        actual,
    }
}

mod operations {
    use super::*;

    #[test]
    fn versions_are_per_key_and_restart_after_delete() {
        let mut db = store();
        assert!(db.is_empty());
        assert_eq!(db.get("k"), Ok(None));
        let meta = db.set("k", vec![0, 255], ttl(5)).unwrap();
        assert_eq!(meta.version, 1);
        let entry = Entry {
            key: "k".into(),
            value: vec![0, 255],
            meta,
        };
        assert_eq!(db.get("k"), Ok(Some(entry)));

        let updated = db.set("k", vec![], SetOptions::default()).unwrap();
        assert_eq!(updated.version, 2);
        assert_eq!(updated.expires_at_ms, None);
        let other = db.set("other", vec![], SetOptions::default()).unwrap();
        assert_eq!(other.version, 1);
        assert_eq!(db.len(), 2);

        assert_eq!(db.delete("k"), Ok(true));
        assert_eq!(db.delete("k"), Ok(false));
        assert_eq!(db.len(), 1);
        let recreated = db.set("k", vec![], SetOptions::default()).unwrap();
        assert_eq!(recreated.version, 1);
    }

    #[test]
    fn rejects_empty_keys_before_conditions() {
        let mut db = store();
        let options = SetOptions {
            only_if_present: true,
            ..Default::default()
        };
        assert_eq!(db.get(""), Err(StoreError::EmptyKey));
        assert_eq!(db.set("", vec![], options), Err(StoreError::EmptyKey));
        assert_eq!(db.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(db.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(db.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expires_at_deadline_and_purges_once() {
        let mut db = store();
        let meta = db.set("k", vec![], ttl(5)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(105));
        db.clock().advance(4);
        assert_eq!(db.len(), 1);
        assert!(db.get("k").unwrap().is_some());
        assert_eq!(db.purge_expired(), 0);

        db.clock().advance(1);
        assert_eq!(db.get("k"), Ok(None));
        assert_eq!(db.delete("k"), Ok(false));
        assert!(db.is_empty());
        assert_eq!(db.len(), 0);
        assert_eq!(db.purge_expired(), 1);
        assert_eq!(db.purge_expired(), 0);
        db.clock().set(100);
        assert_eq!(db.get("k"), Ok(None));
    }

    #[test]
    fn clock_and_deadline_saturate() {
        let mut db = store();
        db.clock().set(u64::MAX - 1);
        let meta = db.set("k", vec![], ttl(10)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert_eq!(db.len(), 1);
        db.clock().advance(10);
        assert_eq!(db.clock().now_ms(), u64::MAX);
        assert!(db.is_empty());
    }

    #[test]
    fn purge_only_removes_entries_from_current_layer() {
        let mut db = store();
        db.set("base", vec![], ttl(0)).unwrap();
        db.begin();
        db.set("outer", vec![], ttl(0)).unwrap();
        db.begin();
        db.set("inner", vec![], ttl(0)).unwrap();
        db.set("live", vec![], SetOptions::default()).unwrap();
        assert_eq!(db.purge_expired(), 1);
        assert_eq!(db.purge_expired(), 0);
        assert_eq!(db.len(), 1);
        db.commit().unwrap();
        assert_eq!(db.purge_expired(), 1);
        db.commit().unwrap();
        assert_eq!(db.purge_expired(), 1);
        assert_eq!(db.len(), 1);
    }
}

mod conditions {
    use super::*;

    #[test]
    fn presence_checks_precede_versions_and_failures_preserve_state() {
        let mut db = store();
        let conflicting = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(3),
            ..Default::default()
        };
        let missing = StoreError::KeyNotFound { key: "k".into() };
        let exists = StoreError::KeyAlreadyExists { key: "k".into() };
        assert_eq!(db.set("k", vec![], conflicting.clone()), Err(missing));
        let insert = SetOptions {
            only_if_absent: true,
            ..Default::default()
        };
        db.set("k", vec![42], insert).unwrap();
        let original = db.get("k").unwrap();
        assert_eq!(db.set("k", vec![], conflicting), Err(exists));

        let update = SetOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..Default::default()
        };
        let stale = SetOptions {
            expected_version: Some(3),
            ..update.clone()
        };
        assert_eq!(db.set("k", vec![], stale), Err(mismatch(3, Some(1))));
        assert_eq!(db.get("k").unwrap(), original);
        assert_eq!(db.set("k", vec![], update).unwrap().version, 2);
    }

    #[test]
    fn absent_and_expired_keys_have_no_version() {
        let mut db = store();
        let checked = SetOptions {
            expected_version: Some(1),
            ..Default::default()
        };
        assert_eq!(db.set("k", vec![], checked.clone()), Err(mismatch(1, None)));
        db.set("k", vec![], SetOptions::default()).unwrap();
        let expired = db.set("k", vec![], ttl(0)).unwrap();
        assert_eq!(expired.version, 2);
        assert_eq!(expired.expires_at_ms, Some(100));
        assert_eq!(db.set("k", vec![], checked), Err(mismatch(1, None)));
        let update = SetOptions {
            only_if_present: true,
            ..Default::default()
        };
        let missing = StoreError::KeyNotFound { key: "k".into() };
        assert_eq!(db.set("k", vec![], update), Err(missing));
        let insert = SetOptions {
            only_if_absent: true,
            ..Default::default()
        };
        assert_eq!(db.set("k", vec![], insert).unwrap().version, 1);
    }

    #[test]
    fn delete_checks_the_live_version() {
        let mut db = store();
        assert_eq!(db.delete_if_version("k", 1), Err(mismatch(1, None)));
        db.set("k", vec![], ttl(1)).unwrap();
        assert_eq!(db.delete_if_version("k", 2), Err(mismatch(2, Some(1))));
        db.clock().advance(1);
        assert_eq!(db.delete_if_version("k", 1), Err(mismatch(1, None)));
        db.set("k", vec![], SetOptions::default()).unwrap();
        assert_eq!(db.delete_if_version("k", 1), Ok(true));
        assert!(db.is_empty());
    }
}

mod transactions {
    use super::*;

    #[test]
    fn purge_reveals_parent_entries_but_keeps_deletes() {
        let mut db = store();
        db.set("k", vec![1], SetOptions::default()).unwrap();
        db.set("hidden", vec![2], SetOptions::default()).unwrap();
        let original = db.get("k").unwrap();
        db.begin();
        db.set("k", vec![3], ttl(1)).unwrap();
        db.delete("hidden").unwrap();
        db.clock().advance(1);
        assert!(db.is_empty());

        assert_eq!(db.purge_expired(), 1);
        assert_eq!(db.get("k").unwrap(), original);
        assert_eq!(db.get("hidden"), Ok(None));
        db.commit().unwrap();
        assert_eq!(db.get("k").unwrap(), original);
        assert_eq!(db.get("hidden"), Ok(None));
    }

    #[test]
    fn rejects_commit_and_rollback_without_a_transaction() {
        let mut db = store();
        assert_eq!(db.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(db.rollback(), Err(StoreError::NoActiveTransaction));
        assert_eq!(db.tx_depth(), 0);
    }

    #[test]
    fn outer_rollback_undoes_inner_commit() {
        let mut db = store();
        db.set("k", vec![1], SetOptions::default()).unwrap();
        let original = db.get("k").unwrap();
        db.begin();
        assert_eq!(db.tx_depth(), 1);
        db.set("k", vec![2], SetOptions::default()).unwrap();
        assert_eq!(db.get("k").unwrap().unwrap().value, vec![2]);
        db.begin();
        assert_eq!(db.tx_depth(), 2);
        assert_eq!(db.delete_if_version("k", 2), Ok(true));
        assert!(db.is_empty());
        db.commit().unwrap();
        assert_eq!(db.get("k"), Ok(None));
        db.rollback().unwrap();
        assert_eq!(db.get("k").unwrap(), original);
    }

    #[test]
    fn inner_rollback_restores_parent_delete() {
        let mut db = store();
        db.set("k", vec![1], SetOptions::default()).unwrap();
        db.begin();
        db.delete("k").unwrap();
        db.begin();
        let meta = db.set("k", vec![2], SetOptions::default()).unwrap();
        assert_eq!(meta.version, 1);
        db.rollback().unwrap();
        assert!(db.is_empty());
        db.commit().unwrap();
        assert_eq!(db.get("k"), Ok(None));
    }

    #[test]
    fn scans_merge_three_layers_before_applying_limit() {
        let mut db = store();
        for key in ["b", "ad", "aa", "a", "0"] {
            db.set(key, vec![1], SetOptions::default()).unwrap();
        }
        db.begin();
        db.delete("aa").unwrap();
        db.set("ac", vec![2], SetOptions::default()).unwrap();
        db.begin();
        db.set("a", vec![], ttl(0)).unwrap();
        db.set("ab", vec![3], SetOptions::default()).unwrap();
        db.begin();
        db.set("ac", vec![4], SetOptions::default()).unwrap();
        assert_eq!(db.tx_depth(), 3);
        assert_eq!(db.len(), 5);
        assert_eq!(db.get("a"), Ok(None));
        assert!(db.scan_prefix("a", Some(0)).is_empty());

        let matches = db.scan_prefix("a", None);
        let keys: Vec<_> = matches.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, ["ab", "ac", "ad"]);
        assert_eq!(matches[1].value, vec![4]);
        assert_eq!(matches[1].meta.version, 2);
        assert_eq!(db.scan_prefix("a", Some(2)), matches[..2]);

        let all = db.scan_prefix("", None);
        let keys: Vec<_> = all.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, ["0", "ab", "ac", "ad", "b"]);
        for depth in (0..3).rev() {
            db.commit().unwrap();
            assert_eq!(db.tx_depth(), depth);
            assert_eq!(db.scan_prefix("", None), all);
        }
    }
}

mod support {
    use super::*;

    #[test]
    fn system_clock_returns_epoch_milliseconds() {
        use std::time::{SystemTime, UNIX_EPOCH};

        let epoch_ms = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        };
        let before = epoch_ms();
        let now = u128::from(SystemClock.now_ms());
        assert!((before..=epoch_ms()).contains(&now));
    }

    #[test]
    fn errors_describe_the_failure() {
        assert!(!StoreError::EmptyKey.to_string().is_empty());
        assert!(!StoreError::NoActiveTransaction.to_string().is_empty());
        let message = mismatch(23, Some(42)).to_string();
        assert!(message.contains("23"));
        assert!(message.contains("42"));
        for error in [
            StoreError::KeyAlreadyExists {
                key: "alpha".into(),
            },
            StoreError::KeyNotFound {
                key: "alpha".into(),
            },
        ] {
            assert!(error.to_string().contains("alpha"));
        }
    }
}
