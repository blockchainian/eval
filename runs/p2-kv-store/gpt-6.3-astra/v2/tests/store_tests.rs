use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

fn new_store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(100))
}

fn ttl(ms: u64) -> SetOptions {
    SetOptions {
        ttl_ms: Some(ms),
        ..SetOptions::default()
    }
}

fn write(store: &mut KvStore<ManualClock>, key: &str, bytes: &[u8]) -> EntryMeta {
    store
        .set(key, bytes.to_vec(), SetOptions::default())
        .unwrap()
}

fn mismatch(expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: "k".into(),
        expected,
        actual,
    }
}

mod entries {
    use super::*;

    #[test]
    fn versions_follow_each_live_key() {
        let mut store = new_store();
        assert!(store.is_empty());
        let meta = write(&mut store, "k", &[0, 255]);
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, None);
        let expected = Entry {
            key: "k".into(),
            value: vec![0, 255],
            meta,
        };
        assert_eq!(store.get("k"), Ok(Some(expected)));

        assert_eq!(write(&mut store, "k", b"new").version, 2);
        assert_eq!(write(&mut store, "other", b"").version, 1);
        assert_eq!(store.len(), 2);
        assert_eq!(store.delete("k"), Ok(true));
        assert_eq!(store.delete("k"), Ok(false));
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.len(), 1);
        assert_eq!(write(&mut store, "k", b"again").version, 1);
    }

    #[test]
    fn empty_keys_fail_before_conditions() {
        let mut store = new_store();
        let options = SetOptions {
            only_if_present: true,
            ..SetOptions::default()
        };
        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(store.set("", vec![], options), Err(StoreError::EmptyKey));
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expiry_is_inclusive_and_recreation_resets_the_version() {
        let mut store = new_store();
        write(&mut store, "k", b"first");
        let meta = store.set("k", vec![2], ttl(5)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(105));
        store.clock().advance(4);
        assert_eq!(store.get("k").unwrap().unwrap().meta, meta);
        assert_eq!(store.purge_expired(), 0);

        store.clock().advance(1);
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("k"), Ok(false));
        assert_eq!(write(&mut store, "k", b"again").version, 1);
    }

    #[test]
    fn zero_ttl_expires_immediately_and_purge_removes_it_once() {
        let mut store = new_store();
        let meta = store.set("k", vec![], ttl(0)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(100));
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn purge_only_affects_the_innermost_layer() {
        let mut store = new_store();
        store.set("base", vec![], ttl(0)).unwrap();
        store.begin();
        store.set("outer", vec![], ttl(0)).unwrap();
        store.begin();
        store.set("inner", vec![], ttl(0)).unwrap();
        write(&mut store, "live", b"ok");

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 1);
        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
    }

    #[test]
    fn purging_an_expired_override_reveals_the_parent_entry() {
        let mut store = new_store();
        write(&mut store, "k", b"base");
        let base = store.get("k").unwrap();

        store.begin();
        store.set("k", vec![], ttl(0)).unwrap();
        assert_eq!(store.get("k"), Ok(None));
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("k"), Ok(base.clone()));

        store.commit().unwrap();
        assert_eq!(store.get("k"), Ok(base));
    }

    #[test]
    fn timestamps_saturate() {
        let mut store = new_store();
        store.clock().set(u64::MAX - 1);
        let meta = store.set("k", vec![], ttl(5)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        store.clock().advance(2);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert!(store.is_empty());
    }
}

mod conditions {
    use super::*;

    #[test]
    fn presence_checks_precede_version_checks_without_mutation() {
        let mut store = new_store();
        let options = SetOptions {
            only_if_present: true,
            only_if_absent: true,
            expected_version: Some(7),
            ..SetOptions::default()
        };
        let missing = StoreError::KeyNotFound { key: "k".into() };
        assert_eq!(store.set("k", vec![], options.clone()), Err(missing));
        assert!(store.is_empty());

        write(&mut store, "k", b"original");
        let original = store.get("k").unwrap();
        let exists = StoreError::KeyAlreadyExists { key: "k".into() };
        assert_eq!(store.set("k", vec![], options), Err(exists));
        assert_eq!(store.get("k"), Ok(original));
    }

    #[test]
    fn expired_keys_satisfy_only_absent_writes() {
        let mut store = new_store();
        let create = SetOptions {
            only_if_absent: true,
            ..ttl(1)
        };
        let update = SetOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..SetOptions::default()
        };
        store.set("k", vec![], create.clone()).unwrap();
        store.clock().advance(1);
        let missing = StoreError::KeyNotFound { key: "k".into() };
        assert_eq!(store.set("k", vec![], update.clone()), Err(missing));
        assert_eq!(store.set("k", vec![], create).unwrap().version, 1);

        let meta = store.set("k", vec![2], update).unwrap();
        assert_eq!(meta.version, 2);
        assert_eq!(meta.expires_at_ms, None);
    }

    #[test]
    fn version_checks_use_the_visible_transaction_entry() {
        let mut store = new_store();
        let options = SetOptions {
            expected_version: Some(1),
            ..SetOptions::default()
        };
        assert_eq!(
            store.set("k", vec![], options.clone()),
            Err(mismatch(1, None))
        );
        write(&mut store, "k", b"base");
        store.begin();
        store.set("k", vec![2], options.clone()).unwrap();
        let current = store.get("k").unwrap();
        assert_eq!(
            store.set("k", vec![], options.clone()),
            Err(mismatch(1, Some(2)))
        );
        assert_eq!(store.get("k"), Ok(current));

        store.set("k", vec![], ttl(0)).unwrap();
        assert_eq!(store.set("k", vec![], options), Err(mismatch(1, None)));
        assert!(store.is_empty());
    }

    #[test]
    fn conditional_delete_requires_a_matching_live_version() {
        let mut store = new_store();
        assert_eq!(store.delete_if_version("k", 1), Err(mismatch(1, None)));
        store.set("k", vec![], ttl(0)).unwrap();
        assert_eq!(store.delete_if_version("k", 1), Err(mismatch(1, None)));

        write(&mut store, "k", b"live");
        assert_eq!(store.delete_if_version("k", 2), Err(mismatch(2, Some(1))));
        assert_eq!(store.delete_if_version("k", 1), Ok(true));
        assert!(store.is_empty());
    }
}

mod scans {
    use super::*;

    #[test]
    fn limits_apply_after_filtering_and_resolving_layers_in_key_order() {
        let mut store = new_store();
        for key in ["a/3", "b", "a/1", "a/2", "a"] {
            write(&mut store, key, b"base");
        }
        store.begin();
        store.delete("a/1").unwrap();
        write(&mut store, "a/2", b"updated");
        store.begin();
        store.set("a/0", vec![], ttl(0)).unwrap();
        write(&mut store, "a/10", b"inserted");

        let all = store.scan_prefix("", None);
        let keys: Vec<_> = all.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, ["a", "a/10", "a/2", "a/3", "b"]);
        assert_eq!(all.len(), store.len());
        assert_eq!(all[1].value, b"inserted");
        assert_eq!(all[2].value, b"updated");
        assert_eq!(store.scan_prefix("a/", None), all[1..4]);
        assert_eq!(store.scan_prefix("a/", Some(2)), all[1..3]);
        assert!(store.scan_prefix("a/", Some(0)).is_empty());
    }
}

mod transactions {
    use super::*;

    #[test]
    fn closing_a_missing_transaction_fails() {
        let mut store = new_store();
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.tx_depth(), 0);
    }

    #[test]
    fn inner_commit_is_undone_by_outer_rollback() {
        let mut store = new_store();
        write(&mut store, "k", b"base");
        let base = store.get("k").unwrap();
        store.begin();
        write(&mut store, "k", b"outer");
        assert_eq!(store.get("k").unwrap().unwrap().value, b"outer");
        store.begin();
        assert_eq!(store.tx_depth(), 2);
        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert_eq!(store.get("k"), Ok(None));

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 1);
        assert!(store.is_empty());
        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("k"), Ok(base));
    }

    #[test]
    fn inner_rollback_preserves_the_outer_delete_on_commit() {
        let mut store = new_store();
        write(&mut store, "k", b"base");
        store.begin();
        store.delete("k").unwrap();
        store.begin();
        assert_eq!(write(&mut store, "k", b"inner").version, 1);
        store.rollback().unwrap();
        assert_eq!(store.get("k"), Ok(None));
        store.commit().unwrap();
        assert!(store.is_empty());
    }

    #[test]
    fn full_commit_preserves_the_innermost_write_and_its_deadline() {
        let mut store = new_store();
        for depth in 1..=3 {
            store.begin();
            let meta = store.set("k", vec![depth], ttl(5)).unwrap();
            assert_eq!(meta.version, u64::from(depth));
            assert_eq!(store.tx_depth(), usize::from(depth));
        }

        let latest = store.get("k").unwrap();
        store.clock().advance(4);
        for depth in (0..3).rev() {
            store.commit().unwrap();
            assert_eq!(store.tx_depth(), depth);
            assert_eq!(store.get("k"), Ok(latest.clone()));
        }
        store.clock().advance(1);
        assert!(store.is_empty());
    }
}

mod diagnostics {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn system_clock_reports_unix_milliseconds() {
        let unix_ms = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        };
        let before = unix_ms();
        let timestamp = u128::from(SystemClock.now_ms());
        assert!((before..=unix_ms()).contains(&timestamp));
    }

    #[test]
    fn version_error_displays_key_and_both_versions() {
        let error: &dyn std::error::Error = &StoreError::VersionMismatch {
            key: "order/abc".into(),
            expected: 42,
            actual: Some(17),
        };
        let message = error.to_string();
        for part in ["order/abc", "42", "17"] {
            assert!(message.contains(part), "{message}");
        }
    }
}
