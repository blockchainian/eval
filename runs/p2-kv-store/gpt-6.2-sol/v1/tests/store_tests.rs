use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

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

fn keys(store: &KvStore<ManualClock>, prefix: &str, limit: Option<usize>) -> Vec<String> {
    store
        .scan_prefix(prefix, limit)
        .into_iter()
        .map(|entry| entry.key)
        .collect()
}

#[test]
fn stores_bytes_and_versions_each_key_independently() {
    let mut store = KvStore::new(ManualClock::new(0));
    assert!(store.is_empty());
    assert_eq!(store.len(), 0);
    assert_eq!(store.get("a"), Ok(None));

    let first = put(&mut store, "a", &[0, 255]);
    assert_eq!(
        first,
        EntryMeta {
            version: 1,
            expires_at_ms: None,
        }
    );
    assert_eq!(
        store.get("a"),
        Ok(Some(Entry {
            key: "a".into(),
            value: vec![0, 255],
            meta: first,
        }))
    );
    assert_eq!(put(&mut store, "b", b"").version, 1);
    assert_eq!(put(&mut store, "a", b"new").version, 2);
    assert_eq!(store.get("a").unwrap().unwrap().value, b"new");
    assert_eq!(store.len(), 2);

    assert_eq!(store.delete("a"), Ok(true));
    assert_eq!(store.get("a"), Ok(None));
    assert_eq!(store.delete("a"), Ok(false));
    assert_eq!(put(&mut store, "a", b"again").version, 1);
    assert_eq!(store.delete("a"), Ok(true));
    assert_eq!(store.delete("b"), Ok(true));
    assert!(store.is_empty());
}

#[test]
fn rejects_empty_keys_before_checking_conditions() {
    let mut store = KvStore::new(ManualClock::new(0));
    assert_eq!(store.get(""), Err(StoreError::EmptyKey));
    assert_eq!(
        store.set(
            "",
            vec![],
            SetOptions {
                only_if_absent: true,
                only_if_present: true,
                expected_version: Some(9),
                ..SetOptions::default()
            }
        ),
        Err(StoreError::EmptyKey)
    );
    assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
    assert_eq!(store.delete_if_version("", 0), Err(StoreError::EmptyKey));
    assert!(store.is_empty());
}

#[test]
fn hides_entries_at_the_exact_expiration_boundary() {
    let mut store = KvStore::new(ManualClock::new(100));
    assert_eq!(
        put_with_ttl(&mut store, "expiring", 10).expires_at_ms,
        Some(110)
    );
    assert_eq!(put_with_ttl(&mut store, "expiring", 10).version, 2);
    assert_eq!(
        put_with_ttl(&mut store, "instant", 0).expires_at_ms,
        Some(100)
    );
    assert_eq!(store.get("instant"), Ok(None));

    store.clock().advance(9);
    assert!(store.get("expiring").unwrap().is_some());
    assert_eq!(store.len(), 1);
    assert!(!store.is_empty());

    store.clock().advance(1);
    assert_eq!(store.get("expiring"), Ok(None));
    assert_eq!(store.delete("expiring"), Ok(false));
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
    let replacement = put(&mut store, "expiring", b"new");
    assert_eq!(replacement.version, 1);
    assert_eq!(replacement.expires_at_ms, None);
}

#[test]
fn purges_only_expired_entries_from_the_current_layer() {
    let mut store = KvStore::new(ManualClock::new(0));
    put_with_ttl(&mut store, "base-expiring", 5);
    put(&mut store, "base-live", b"base");
    store.begin();
    put_with_ttl(&mut store, "outer-expiring", 5);
    store.begin();
    put_with_ttl(&mut store, "inner-expiring", 5);
    put(&mut store, "inner-live", b"inner");
    assert_eq!(store.delete("base-live"), Ok(true));

    store.clock().advance(5);
    assert_eq!(store.purge_expired(), 1);
    assert_eq!(store.purge_expired(), 0);
    assert_eq!(keys(&store, "", None), ["inner-live"]);

    store.commit().unwrap();
    assert_eq!(store.purge_expired(), 1);
    assert_eq!(store.purge_expired(), 0);
    assert_eq!(keys(&store, "", None), ["inner-live"]);

    store.rollback().unwrap();
    assert_eq!(store.purge_expired(), 1);
    assert_eq!(store.purge_expired(), 0);
    assert_eq!(keys(&store, "", None), ["base-live"]);
    store.clock().set(0);
    assert_eq!(store.get("base-expiring"), Ok(None));
}

#[test]
fn time_and_expiration_arithmetic_saturate() {
    let mut store = KvStore::new(ManualClock::new(u64::MAX - 1));
    assert_eq!(
        put_with_ttl(&mut store, "a", 10).expires_at_ms,
        Some(u64::MAX)
    );
    assert!(store.get("a").unwrap().is_some());
    store.clock().advance(10);
    assert_eq!(store.clock().now_ms(), u64::MAX);
    assert_eq!(store.get("a"), Ok(None));
    store.clock().set(3);
    assert_eq!(store.clock().now_ms(), 3);
}

#[test]
fn conditional_set_checks_flags_then_version_without_mutating_on_failure() {
    let mut store = KvStore::new(ManualClock::new(0));
    let both_flags = SetOptions {
        ttl_ms: Some(0),
        expected_version: Some(99),
        only_if_absent: true,
        only_if_present: true,
    };
    let require_present = SetOptions {
        only_if_absent: false,
        ..both_flags.clone()
    };
    let require_version = SetOptions {
        only_if_present: false,
        ..require_present.clone()
    };
    let not_found = StoreError::KeyNotFound { key: "a".into() };
    let exists = StoreError::KeyAlreadyExists { key: "a".into() };
    let missing_version = StoreError::VersionMismatch {
        key: "a".into(),
        expected: 99,
        actual: None,
    };

    for expired in [false, true] {
        if expired {
            put_with_ttl(&mut store, "a", 0);
        }
        assert_eq!(
            store.set("a", vec![2], both_flags.clone()),
            Err(not_found.clone())
        );
        assert_eq!(
            store.set("a", vec![2], require_present.clone()),
            Err(not_found.clone())
        );
        assert_eq!(
            store.set("a", vec![2], require_version.clone()),
            Err(missing_version.clone())
        );
        assert_eq!(store.get("a"), Ok(None));
    }

    let create_only = SetOptions {
        only_if_absent: true,
        ..SetOptions::default()
    };
    assert_eq!(
        store
            .set("a", vec![3], create_only.clone())
            .unwrap()
            .version,
        1
    );
    let original = store.get("a").unwrap().unwrap();
    assert_eq!(store.set("a", vec![2], both_flags), Err(exists.clone()));
    assert_eq!(store.set("a", vec![2], create_only), Err(exists));
    assert_eq!(
        store.set("a", vec![2], require_present),
        Err(StoreError::VersionMismatch {
            key: "a".into(),
            expected: 99,
            actual: Some(1),
        })
    );
    assert_eq!(store.get("a"), Ok(Some(original)));

    assert_eq!(
        store
            .set(
                "a",
                vec![4],
                SetOptions {
                    only_if_present: true,
                    expected_version: Some(1),
                    ..SetOptions::default()
                }
            )
            .unwrap()
            .version,
        2
    );
    assert_eq!(store.get("a").unwrap().unwrap().value, [4]);
}

#[test]
fn conditional_delete_requires_a_matching_live_version() {
    let mut store = KvStore::new(ManualClock::new(0));
    let missing = StoreError::VersionMismatch {
        key: "a".into(),
        expected: 1,
        actual: None,
    };
    assert_eq!(store.delete_if_version("a", 1), Err(missing.clone()));
    put_with_ttl(&mut store, "a", 1);
    store.clock().advance(1);
    assert_eq!(store.delete_if_version("a", 1), Err(missing));

    put(&mut store, "a", b"old");
    put(&mut store, "a", b"new");
    assert_eq!(
        store.delete_if_version("a", 1),
        Err(StoreError::VersionMismatch {
            key: "a".into(),
            expected: 1,
            actual: Some(2),
        })
    );
    assert_eq!(store.get("a").unwrap().unwrap().value, b"new");
    assert_eq!(store.delete_if_version("a", 2), Ok(true));
    assert_eq!(store.get("a"), Ok(None));
}

#[test]
fn scans_visible_entries_in_key_order_before_applying_limits() {
    let mut store = KvStore::new(ManualClock::new(0));
    put(&mut store, "b", b"other");
    put(&mut store, "a/3", b"old");
    put(&mut store, "a/0", b"base");
    put_with_ttl(&mut store, "a/1", 1);
    put(&mut store, "a/é", b"unicode");
    store.clock().advance(1);

    store.begin();
    assert_eq!(store.delete("a/0"), Ok(true));
    put(&mut store, "a/3", b"updated");
    store.begin();
    put(&mut store, "a/2", b"inserted");

    assert_eq!(keys(&store, "", None), ["a/2", "a/3", "a/é", "b"]);
    assert_eq!(keys(&store, "a/", None), ["a/2", "a/3", "a/é"]);
    assert_eq!(keys(&store, "a/é", None), ["a/é"]);
    assert_eq!(keys(&store, "a/", Some(2)), ["a/2", "a/3"]);
    assert!(keys(&store, "a/", Some(0)).is_empty());
    assert!(keys(&store, "missing", None).is_empty());
    assert_eq!(store.scan_prefix("a/3", None)[0].value, b"updated");
    assert_eq!(store.len(), 4);
}

#[test]
fn single_transaction_preserves_base_on_rollback_and_updates_it_on_commit() {
    let mut store = KvStore::new(ManualClock::new(0));
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
    assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));

    put(&mut store, "a", b"base");
    store.begin();
    assert_eq!(store.tx_depth(), 1);
    assert_eq!(store.delete("a"), Ok(true));
    assert!(store.is_empty());
    assert_eq!(put(&mut store, "a", b"replacement").version, 1);
    assert_eq!(store.get("a").unwrap().unwrap().value, b"replacement");
    store.rollback().unwrap();
    assert_eq!(store.get("a").unwrap().unwrap().value, b"base");

    store.begin();
    assert_eq!(store.delete("a"), Ok(true));
    put(&mut store, "b", b"committed");
    store.commit().unwrap();
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(keys(&store, "", None), ["b"]);
}

#[test]
fn inner_commit_is_part_of_the_outer_rollback() {
    let mut store = KvStore::new(ManualClock::new(0));
    put(&mut store, "a", b"base");
    store.begin();
    assert_eq!(put(&mut store, "a", b"outer").version, 2);
    put(&mut store, "outer", b"outer");

    store.begin();
    assert_eq!(store.tx_depth(), 2);
    assert_eq!(store.delete_if_version("a", 2), Ok(true));
    assert_eq!(store.get("a"), Ok(None));
    put(&mut store, "inner", b"inner");
    store.commit().unwrap();
    assert_eq!(store.tx_depth(), 1);
    assert_eq!(keys(&store, "", None), ["inner", "outer"]);

    store.rollback().unwrap();
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(keys(&store, "", None), ["a"]);
    let entry = store.get("a").unwrap().unwrap();
    assert_eq!(entry.value, b"base");
    assert_eq!(entry.meta.version, 1);
}

#[test]
fn inner_rollback_restores_parent_before_outer_commit() {
    let mut store = KvStore::new(ManualClock::new(0));
    put(&mut store, "a", b"base");
    store.begin();
    assert_eq!(put(&mut store, "a", b"outer").version, 2);
    store.begin();
    put(&mut store, "inner", b"inner");
    assert_eq!(store.delete("a"), Ok(true));
    store.rollback().unwrap();
    assert_eq!(store.tx_depth(), 1);
    assert_eq!(keys(&store, "", None), ["a"]);

    store.commit().unwrap();
    assert_eq!(store.tx_depth(), 0);
    let entry = store.get("a").unwrap().unwrap();
    assert_eq!(entry.value, b"outer");
    assert_eq!(entry.meta.version, 2);
}

#[test]
fn three_levels_commit_writes_and_deletes_to_base() {
    let mut store = KvStore::new(ManualClock::new(0));
    put(&mut store, "a", b"base");
    put(&mut store, "b", b"base");
    store.begin();
    assert_eq!(store.delete("b"), Ok(true));
    store.begin();
    assert_eq!(put(&mut store, "b", b"middle").version, 1);
    put(&mut store, "middle", b"middle");
    store.begin();
    assert_eq!(store.tx_depth(), 3);

    assert_eq!(put(&mut store, "b", b"inner").version, 2);
    assert_eq!(store.delete("a"), Ok(true));
    assert_eq!(store.delete("middle"), Ok(true));
    put(&mut store, "inner", b"inner");
    for depth in (0..3).rev() {
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), depth);
        assert_eq!(keys(&store, "", None), ["b", "inner"]);
    }
    let entry = store.get("b").unwrap().unwrap();
    assert_eq!(entry.value, b"inner");
    assert_eq!(entry.meta.version, 2);
}

#[test]
fn expired_transaction_write_shadows_the_previous_value_until_removed() {
    let mut store = KvStore::new(ManualClock::new(0));
    put(&mut store, "a", b"base");
    store.begin();
    assert_eq!(put_with_ttl(&mut store, "a", 0).version, 2);
    assert_eq!(store.get("a"), Ok(None));
    assert!(store.is_empty());

    store.rollback().unwrap();
    assert_eq!(store.get("a").unwrap().unwrap().value, b"base");

    store.begin();
    put_with_ttl(&mut store, "a", 0);
    assert_eq!(store.get("a"), Ok(None));
    assert_eq!(store.purge_expired(), 1);
    assert_eq!(store.get("a").unwrap().unwrap().value, b"base");
    store.commit().unwrap();
    assert_eq!(store.get("a").unwrap().unwrap().value, b"base");
}

#[test]
fn clocks_and_error_messages_are_usable() {
    let now_ms = SystemClock.now_ms();
    assert!(now_ms > 0);

    let mismatch = StoreError::VersionMismatch {
        key: "example-key".into(),
        expected: 17,
        actual: Some(23),
    };
    let error: &dyn std::error::Error = &mismatch;
    let message = error.to_string();
    assert!(message.contains("example-key"));
    assert!(message.contains("17"));
    assert!(message.contains("23"));

    for error in [
        StoreError::EmptyKey,
        StoreError::NoActiveTransaction,
        StoreError::KeyAlreadyExists {
            key: "example-key".into(),
        },
        StoreError::KeyNotFound {
            key: "example-key".into(),
        },
    ] {
        assert!(!error.to_string().trim().is_empty());
    }
}
