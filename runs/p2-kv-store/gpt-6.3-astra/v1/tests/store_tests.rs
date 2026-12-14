use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

type Store = KvStore<ManualClock>;

fn setup() -> Store {
    Store::new(ManualClock::new(100))
}

fn write(store: &mut Store, key: &str, value: &[u8], ttl_ms: Option<u64>) -> EntryMeta {
    let options = SetOptions {
        ttl_ms,
        ..Default::default()
    };

    store.set(key, value.to_vec(), options).unwrap()
}

mod basic {
    use super::*;

    #[test]
    fn store_bytes_and_version_each_key_independently() {
        let mut store = setup();
        assert!(store.is_empty());
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.delete("a"), Ok(false));

        let meta = write(&mut store, "a", &[0, 255], None);
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, None);
        let entry = Entry {
            key: "a".into(),
            value: vec![0, 255],
            meta,
        };
        assert_eq!(store.get("a"), Ok(Some(entry)));

        assert_eq!(write(&mut store, "a", b"", None).version, 2);
        assert_eq!(write(&mut store, "b", b"", None).version, 1);
        assert_eq!(store.len(), 2);
        assert_eq!(store.delete("a"), Ok(true));
        assert_eq!(store.delete("a"), Ok(false));
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.len(), 1);
        assert_eq!(write(&mut store, "a", b"again", None).version, 1);
    }

    #[test]
    fn reject_empty_keys_before_checking_conditions() {
        let mut store = setup();
        let options = SetOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..Default::default()
        };

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(store.set("", vec![], options), Err(StoreError::EmptyKey));
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }
}

mod expiration {
    use super::*;

    #[test]
    fn hide_entries_at_the_deadline_and_purge_once() {
        let mut store = setup();
        let meta = write(&mut store, "a", b"soon", Some(2));
        assert_eq!(meta.expires_at_ms, Some(102));
        assert_eq!(
            write(&mut store, "b", b"", Some(0)).expires_at_ms,
            Some(100)
        );
        assert_eq!(store.get("b"), Ok(None));
        assert_eq!(store.len(), 1);

        store.clock().advance(1);
        assert_eq!(store.get("a").unwrap().unwrap().meta, meta);
        assert_eq!(store.purge_expired(), 1);
        store.clock().advance(1);
        assert_eq!(store.get("a"), Ok(None));
        assert!(store.is_empty());
        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.delete("a"), Ok(false));
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);

        store.clock().set(100);
        assert!(store.is_empty());
    }

    #[test]
    fn clear_previous_ttl_on_overwrite() {
        let mut store = setup();
        write(&mut store, "a", b"temporary", Some(1));
        let meta = write(&mut store, "a", b"permanent", None);
        assert_eq!(meta.expires_at_ms, None);

        store.clock().advance(1);
        assert_eq!(store.get("a").unwrap().unwrap().meta, meta);
        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn saturate_both_clock_and_deadline() {
        let mut store = setup();
        let meta = write(&mut store, "a", b"", Some(u64::MAX));
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert_eq!(store.len(), 1);

        store.clock().advance(u64::MAX);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert!(store.is_empty());
    }

    #[test]
    fn purge_only_the_innermost_layer() {
        let mut store = setup();
        write(&mut store, "base", b"", Some(1));
        store.begin();
        write(&mut store, "outer", b"", Some(1));
        store.begin();
        write(&mut store, "inner", b"", Some(1));
        write(&mut store, "other", b"", Some(1));
        write(&mut store, "live", b"", None);

        store.clock().advance(1);
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 1);
        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert!(store.is_empty());
    }
}

mod conditions {
    use super::*;

    #[test]
    fn check_presence_before_version_and_preserve_failed_writes() {
        let mut store = setup();
        let mut options = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(2),
            ttl_ms: Some(0),
        };
        let missing = StoreError::KeyNotFound { key: "a".into() };
        let exists = StoreError::KeyAlreadyExists { key: "a".into() };
        assert_eq!(
            store.set("a", vec![], options.clone()),
            Err(missing.clone())
        );

        write(&mut store, "a", b"original", Some(5));
        let original = store.get("a").unwrap().unwrap();
        assert_eq!(store.set("a", vec![], options.clone()), Err(exists));
        options.only_if_absent = false;
        let mismatch = StoreError::VersionMismatch {
            key: "a".into(),
            expected: 2,
            actual: Some(1),
        };
        assert_eq!(store.set("a", vec![], options.clone()), Err(mismatch));
        assert_eq!(store.get("a"), Ok(Some(original)));

        options.expected_version = Some(1);
        let meta = store.set("a", vec![1], options.clone()).unwrap();
        assert_eq!(meta.version, 2);
        assert_eq!(store.set("a", vec![], options), Err(missing));
    }

    #[test]
    fn treat_expired_and_missing_keys_alike() {
        let mut store = setup();
        write(&mut store, "expired", b"", Some(1));
        store.clock().advance(1);

        for key in ["missing", "expired"] {
            let mismatch = StoreError::VersionMismatch {
                key: key.into(),
                expected: 1,
                actual: None,
            };
            let mut options = SetOptions {
                expected_version: Some(1),
                ..Default::default()
            };
            assert_eq!(store.delete_if_version(key, 1), Err(mismatch.clone()));
            assert_eq!(store.set(key, vec![], options.clone()), Err(mismatch));

            options.expected_version = None;
            options.only_if_absent = true;
            let meta = store.set(key, vec![2], options.clone()).unwrap();
            assert_eq!(meta.version, 1);
            assert_eq!(
                store.set(key, vec![], options),
                Err(StoreError::KeyAlreadyExists { key: key.into() })
            );
        }
    }

    #[test]
    fn delete_only_the_matching_visible_version() {
        let mut store = setup();
        write(&mut store, "a", b"old", None);
        store.begin();
        write(&mut store, "a", b"new", None);
        let mismatch = StoreError::VersionMismatch {
            key: "a".into(),
            expected: 1,
            actual: Some(2),
        };
        assert_eq!(store.delete_if_version("a", 1), Err(mismatch));
        assert_eq!(store.delete_if_version("a", 2), Ok(true));
        assert!(store.is_empty());

        store.rollback().unwrap();
        assert_eq!(store.delete_if_version("a", 1), Ok(true));
        assert!(store.is_empty());
    }
}

mod scans {
    use super::*;

    #[test]
    fn order_and_limit_live_results_after_resolving_layers() {
        let mut store = setup();
        for key in ["p/é", "p/b", "p/a", "q", "p/", "other"] {
            write(&mut store, key, b"base", None);
        }
        write(&mut store, "p/0", b"", Some(0));
        store.begin();
        assert_eq!(store.delete("p/a"), Ok(true));
        write(&mut store, "p/c", b"outer", None);
        store.begin();
        write(&mut store, "p/b", b"inner", None);
        write(&mut store, "p/d", b"", None);

        let all = store.scan_prefix("", None);
        let keys: Vec<_> = all.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, ["other", "p/", "p/b", "p/c", "p/d", "p/é", "q"]);
        assert_eq!(all.len(), store.len());
        assert_eq!(all[2].value, b"inner");
        assert_eq!(all[2].meta.version, 2);
        assert_eq!(store.scan_prefix("p/", None), all[1..6]);
        assert_eq!(store.scan_prefix("p/", Some(2)), all[1..3]);
        assert!(store.scan_prefix("", Some(0)).is_empty());
        assert!(store.scan_prefix("absent", None).is_empty());
    }
}

mod transactions {
    use super::*;

    #[test]
    fn reject_commit_and_rollback_without_begin() {
        let mut store = setup();
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.tx_depth(), 0);
    }

    #[test]
    fn commit_inner_changes_then_roll_back_outer_changes() {
        let mut store = setup();
        write(&mut store, "a", b"base", None);
        let original = store.scan_prefix("", None);

        store.begin();
        assert_eq!(store.tx_depth(), 1);
        write(&mut store, "b", b"outer", None);
        store.begin();
        assert_eq!(store.tx_depth(), 2);
        assert_eq!(store.delete("a"), Ok(true));
        assert_eq!(write(&mut store, "b", b"inner", None).version, 2);
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.get("b").unwrap().unwrap().value, b"inner");

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.scan_prefix("", None), original);
    }

    #[test]
    fn roll_back_inner_changes_then_commit_outer_changes() {
        let mut store = setup();
        write(&mut store, "a", b"base", None);
        store.begin();
        assert_eq!(store.delete("a"), Ok(true));
        write(&mut store, "b", b"outer", None);

        store.begin();
        assert_eq!(write(&mut store, "a", b"inner", None).version, 1);
        assert_eq!(store.delete("b"), Ok(true));
        store.rollback().unwrap();
        assert_eq!(store.get("a"), Ok(None));
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.len(), 1);
        assert_eq!(store.get("b").unwrap().unwrap().value, b"outer");
    }

    #[test]
    fn commit_three_layers_without_resetting_versions_or_deadlines() {
        let mut store = setup();
        write(&mut store, "a", b"base", None);
        write(&mut store, "b", b"base", None);
        store.begin();
        write(&mut store, "a", b"first", None);
        store.begin();
        assert_eq!(store.delete("b"), Ok(true));
        store.begin();
        let options = SetOptions {
            expected_version: Some(2),
            ttl_ms: Some(10),
            ..Default::default()
        };
        let meta = store.set("a", vec![3], options).unwrap();
        assert_eq!(meta.version, 3);
        assert_eq!(meta.expires_at_ms, Some(110));

        for depth in (1..=3).rev() {
            assert_eq!(store.tx_depth(), depth);
            store.clock().advance(1);
            store.commit().unwrap();
            assert_eq!(store.get("a").unwrap().unwrap().meta, meta);
            assert_eq!(store.get("b"), Ok(None));
        }

        assert_eq!(store.tx_depth(), 0);
        store.clock().set(110);
        assert!(store.is_empty());
    }

    #[test]
    fn hide_the_parent_when_an_override_expires_until_rollback() {
        let mut store = setup();
        write(&mut store, "a", b"base", None);
        store.begin();
        write(&mut store, "a", b"temporary", Some(1));
        store.clock().advance(1);
        assert_eq!(store.get("a"), Ok(None));
        assert!(store.is_empty());
        assert!(store.scan_prefix("", None).is_empty());

        store.rollback().unwrap();
        assert_eq!(store.get("a").unwrap().unwrap().value, b"base");
    }
}

mod support {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn read_unix_milliseconds() {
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
    fn describe_errors_with_the_key_and_versions() {
        let errors = [
            StoreError::EmptyKey,
            StoreError::NoActiveTransaction,
            StoreError::KeyAlreadyExists { key: "item".into() },
            StoreError::KeyNotFound { key: "item".into() },
            StoreError::VersionMismatch {
                key: "item".into(),
                expected: 47,
                actual: Some(32),
            },
        ];
        let messages = errors.map(|error| error.to_string());
        assert!(messages.iter().all(|message| !message.trim().is_empty()));
        assert!(messages[2..].iter().all(|message| message.contains("item")));
        assert!(messages[4].contains("47"));
        assert!(messages[4].contains("32"));
    }
}
