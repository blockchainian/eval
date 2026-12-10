use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

fn store() -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(100))
}

fn put(store: &mut KvStore<ManualClock>, key: &str, value: &[u8]) -> EntryMeta {
    store
        .set(key, value.to_vec(), SetOptions::default())
        .unwrap()
}

fn put_with_ttl(store: &mut KvStore<ManualClock>, key: &str, ttl_ms: u64) -> EntryMeta {
    store
        .set(
            key,
            vec![1],
            SetOptions {
                ttl_ms: Some(ttl_ms),
                ..SetOptions::default()
            },
        )
        .unwrap()
}

fn value(store: &KvStore<ManualClock>, key: &str) -> Option<Vec<u8>> {
    store.get(key).unwrap().map(|entry| entry.value)
}

fn keys(entries: &[Entry]) -> Vec<&str> {
    entries.iter().map(|entry| entry.key.as_str()).collect()
}

fn mismatch(key: &str, expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: key.to_owned(),
        expected,
        actual,
    }
}

mod entries {
    use super::*;

    #[test]
    fn reads_overwrites_deletes_and_recreates_byte_values() {
        let mut store = store();
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.delete("key"), Ok(false));

        let meta = put(&mut store, "key", &[0, 255]);
        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at_ms, None);
        assert_eq!(
            store.get("key"),
            Ok(Some(Entry {
                key: "key".to_owned(),
                value: vec![0, 255],
                meta,
            }))
        );
        assert_eq!(put(&mut store, "key", b"").version, 2);
        assert_eq!(value(&store, "key"), Some(vec![]));
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        assert_eq!(store.delete("key"), Ok(true));
        assert_eq!(store.delete("key"), Ok(false));
        assert!(store.is_empty());
        assert_eq!(put(&mut store, "key", b"new").version, 1);
        assert_eq!(put(&mut store, "other", b"new").version, 1);
    }

    #[test]
    fn rejects_empty_keys_before_applying_conditions() {
        let mut store = store();
        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(
            store.set(
                "",
                vec![],
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(3),
                    ..SetOptions::default()
                },
            ),
            Err(StoreError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }

    #[test]
    fn conditionally_deletes_only_the_matching_live_version() {
        let mut store = store();
        assert_eq!(
            store.delete_if_version("key", 1),
            Err(mismatch("key", 1, None))
        );

        put(&mut store, "key", b"value");
        assert_eq!(
            store.delete_if_version("key", 2),
            Err(mismatch("key", 2, Some(1)))
        );
        assert_eq!(value(&store, "key"), Some(b"value".to_vec()));
        assert_eq!(store.delete_if_version("key", 1), Ok(true));

        put_with_ttl(&mut store, "key", 1);
        store.clock().advance(1);
        assert_eq!(
            store.delete_if_version("key", 1),
            Err(mismatch("key", 1, None))
        );
        assert_eq!(store.purge_expired(), 1);
    }

    #[test]
    fn conditional_sets_apply_checks_in_order_without_mutating_on_failure() {
        let mut store = store();
        let absent = SetOptions {
            only_if_absent: true,
            ..SetOptions::default()
        };
        let present = SetOptions {
            only_if_present: true,
            ..SetOptions::default()
        };
        let both = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(99),
            ..SetOptions::default()
        };
        let version = SetOptions {
            expected_version: Some(1),
            ..SetOptions::default()
        };
        let not_found = StoreError::KeyNotFound { key: "key".into() };
        let already_exists = StoreError::KeyAlreadyExists { key: "key".into() };

        for options in [present.clone(), both.clone()] {
            assert_eq!(store.set("key", vec![], options), Err(not_found.clone()));
        }
        assert_eq!(
            store.set("key", vec![], version.clone()),
            Err(mismatch("key", 1, None))
        );
        assert_eq!(
            store.set("key", vec![1], absent.clone()).unwrap().version,
            1
        );

        for options in [absent.clone(), both.clone()] {
            assert_eq!(
                store.set("key", vec![], options),
                Err(already_exists.clone())
            );
        }
        assert_eq!(value(&store, "key"), Some(vec![1]));
        assert_eq!(
            store
                .set(
                    "key",
                    vec![2],
                    SetOptions {
                        only_if_present: true,
                        ..version.clone()
                    }
                )
                .unwrap()
                .version,
            2
        );
        assert_eq!(
            store.set("key", vec![], version.clone()),
            Err(mismatch("key", 1, Some(2)))
        );
        assert_eq!(value(&store, "key"), Some(vec![2]));

        put_with_ttl(&mut store, "key", 1);
        store.clock().advance(1);
        assert_eq!(store.set("key", vec![], present), Err(not_found.clone()));
        assert_eq!(store.set("key", vec![], both), Err(not_found));
        assert_eq!(
            store.set("key", vec![], version),
            Err(mismatch("key", 1, None))
        );
        assert_eq!(store.set("key", vec![3], absent).unwrap().version, 1);
    }
}

mod expiration {
    use super::*;

    #[test]
    fn expires_at_the_boundary_and_resets_version_on_recreation() {
        let mut store = store();
        put(&mut store, "key", b"old");
        let meta = put_with_ttl(&mut store, "key", 10);
        assert_eq!(meta.version, 2);
        assert_eq!(meta.expires_at_ms, Some(110));

        store.clock().advance(9);
        assert_eq!(store.get("key").unwrap().unwrap().meta, meta);
        assert_eq!(store.len(), 1);
        assert_eq!(store.purge_expired(), 0);

        store.clock().advance(1);
        assert_eq!(store.get("key"), Ok(None));
        assert!(store.is_empty());
        assert_eq!(store.delete("key"), Ok(false));
        assert_eq!(put(&mut store, "key", b"new").version, 1);
    }

    #[test]
    fn zero_ttl_expires_immediately_and_expiry_time_saturates() {
        let mut store = store();
        assert_eq!(put_with_ttl(&mut store, "zero", 0).expires_at_ms, Some(100));
        assert_eq!(store.get("zero"), Ok(None));
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);

        store.clock().set(u64::MAX - 1);
        assert_eq!(
            put_with_ttl(&mut store, "key", 20).expires_at_ms,
            Some(u64::MAX)
        );
        assert!(store.get("key").unwrap().is_some());
        store.clock().advance(20);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert_eq!(store.get("key"), Ok(None));
    }

    #[test]
    fn purge_removes_expired_writes_only_from_the_current_layer() {
        let mut store = store();
        put(&mut store, "shadowed", b"base");
        put(&mut store, "deleted", b"base");
        put_with_ttl(&mut store, "base-expired", 0);
        store.begin();
        put_with_ttl(&mut store, "outer-expired", 0);
        store.begin();
        put_with_ttl(&mut store, "shadowed", 0);
        put_with_ttl(&mut store, "inner-expired", 0);
        assert_eq!(store.delete("deleted"), Ok(true));

        assert_eq!(store.get("shadowed"), Ok(None));
        assert!(store.is_empty());
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(value(&store, "shadowed"), Some(b"base".to_vec()));
        assert_eq!(store.get("deleted"), Ok(None));
        assert_eq!(store.purge_expired(), 0);
        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(keys(&store.scan_prefix("", None)), ["shadowed"]);
    }
}

mod scans {
    use super::*;

    #[test]
    fn orders_and_limits_live_entries_in_the_transaction_view() {
        let mut store = store();
        for key in ["p:猫", "p:2", "p:1", "other", "p:0"] {
            put(&mut store, key, b"base");
        }
        put_with_ttl(&mut store, "p:expired", 0);
        store.begin();
        assert_eq!(store.delete("p:0"), Ok(true));
        put(&mut store, "p:2", b"updated");
        store.begin();
        put(&mut store, "p:10", b"inserted");

        let matching = store.scan_prefix("p:", None);
        assert_eq!(keys(&matching), ["p:1", "p:10", "p:2", "p:猫"]);
        assert_eq!(matching[2].value, b"updated");
        assert_eq!(matching[2].meta.version, 2);
        assert_eq!(keys(&store.scan_prefix("p:", Some(2))), ["p:1", "p:10"]);
        assert!(store.scan_prefix("", Some(0)).is_empty());
        assert!(store.scan_prefix("missing", None).is_empty());
        assert_eq!(
            keys(&store.scan_prefix("", None)),
            ["other", "p:1", "p:10", "p:2", "p:猫"]
        );
        assert_eq!(store.len(), 5);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn commit_and_rollback_require_an_active_transaction() {
        let mut store = store();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn rolls_back_inner_commit_and_restores_base_versions() {
        let mut store = store();
        put(&mut store, "base", b"original");
        store.begin();
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(put(&mut store, "base", b"outer").version, 2);
        store.begin();
        assert_eq!(store.tx_depth(), 2);
        assert_eq!(store.delete_if_version("base", 2), Ok(true));
        put(&mut store, "inner", b"new");
        store.commit().unwrap();

        assert_eq!(store.tx_depth(), 1);
        assert_eq!(store.get("base"), Ok(None));
        assert_eq!(value(&store, "inner"), Some(b"new".to_vec()));
        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(value(&store, "base"), Some(b"original".to_vec()));
        assert_eq!(store.get("base").unwrap().unwrap().meta.version, 1);
        assert_eq!(store.get("inner"), Ok(None));
    }

    #[test]
    fn rolls_back_inner_layer_and_commits_outer_writes() {
        let mut store = store();
        put(&mut store, "keep", b"original");
        store.begin();
        put(&mut store, "outer", b"new");
        store.begin();
        assert_eq!(store.delete("keep"), Ok(true));
        assert_eq!(store.delete("outer"), Ok(true));
        assert!(store.is_empty());
        store.rollback().unwrap();

        assert_eq!(store.tx_depth(), 1);
        assert_eq!(value(&store, "keep"), Some(b"original".to_vec()));
        assert_eq!(value(&store, "outer"), Some(b"new".to_vec()));
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn commits_three_layers_with_recreation_deletion_and_absolute_expiry() {
        let mut store = store();
        put(&mut store, "recreated", b"base");
        put(&mut store, "deleted", b"base");
        put(&mut store, "expired", b"base");
        store.begin();
        assert_eq!(store.delete("recreated"), Ok(true));
        store.begin();
        assert_eq!(put(&mut store, "recreated", b"new").version, 1);
        store.begin();
        assert_eq!(store.tx_depth(), 3);
        assert_eq!(store.delete("deleted"), Ok(true));
        assert_eq!(put_with_ttl(&mut store, "expired", 2).version, 2);
        store.clock().advance(2);

        for depth in (0..3).rev() {
            assert_eq!(store.get("expired"), Ok(None));
            assert_eq!(store.get("deleted"), Ok(None));
            store.commit().unwrap();
            assert_eq!(store.tx_depth(), depth);
        }
        assert_eq!(value(&store, "recreated"), Some(b"new".to_vec()));
        assert_eq!(store.get("deleted"), Ok(None));
        assert_eq!(store.get("expired"), Ok(None));
        assert_eq!(store.len(), 1);
        assert_eq!(store.purge_expired(), 1);
    }
}

mod support {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn system_clock_returns_unix_epoch_milliseconds() {
        let before = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_millis();
        let now = u128::from(SystemClock.now_ms());
        let after = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_millis();
        assert!((before..=after).contains(&now));
    }

    #[test]
    fn errors_have_readable_messages() {
        assert_eq!(StoreError::EmptyKey.to_string(), "Key cannot be empty");
        assert_eq!(
            StoreError::NoActiveTransaction.to_string(),
            "No active transaction"
        );
        assert_eq!(
            mismatch("key", 2, Some(3)).to_string(),
            "Version mismatch for key \"key\": expected 2, found 3"
        );
        assert_eq!(
            mismatch("key", 2, None).to_string(),
            "Version mismatch for key \"key\": expected 2, but the key is absent"
        );
        assert_eq!(
            StoreError::KeyAlreadyExists { key: "key".into() }.to_string(),
            "Key \"key\" already exists"
        );
        assert_eq!(
            StoreError::KeyNotFound { key: "key".into() }.to_string(),
            "Key \"key\" was not found"
        );
    }
}
