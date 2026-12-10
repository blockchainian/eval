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
    let options = SetOptions {
        ttl_ms: Some(ttl_ms),
        ..SetOptions::default()
    };

    store.set(key, vec![], options).unwrap()
}

fn keys(entries: Vec<Entry>) -> Vec<String> {
    entries.into_iter().map(|entry| entry.key).collect()
}

fn mismatch(key: &str, expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: key.into(),
        expected,
        actual,
    }
}

mod entries {
    use super::*;

    #[test]
    fn writes_overwrites_and_deletes_binary_values() {
        let mut store = store();
        assert_eq!(store.get("key"), Ok(None));
        assert!(store.is_empty());

        let meta = put(&mut store, "key", &[0, 255]);
        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at_ms: None,
            }
        );
        assert_eq!(
            store.get("key"),
            Ok(Some(Entry {
                key: "key".into(),
                value: vec![0, 255],
                meta,
            }))
        );
        assert_eq!(store.len(), 1);

        assert_eq!(put(&mut store, "key", b"updated").version, 2);
        assert_eq!(put(&mut store, "other", b"").version, 1);
        assert_eq!(store.get("key").unwrap().unwrap().value, b"updated");
        assert_eq!(store.len(), 2);

        assert_eq!(store.delete("key"), Ok(true));
        assert_eq!(store.delete("key"), Ok(false));
        assert_eq!(put(&mut store, "key", b"re-created").version, 1);
        assert_eq!(store.delete("key"), Ok(true));
        assert_eq!(store.delete("other"), Ok(true));
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_empty_keys_before_conditions() {
        let mut store = store();
        let options = SetOptions {
            only_if_present: true,
            expected_version: Some(5),
            ..SetOptions::default()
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
    fn expires_at_boundary_and_resets_version_on_recreation() {
        let mut store = store();
        put(&mut store, "key", b"first");
        let meta = put_with_ttl(&mut store, "key", 10);
        assert_eq!(meta.version, 2);
        assert_eq!(meta.expires_at_ms, Some(110));

        store.clock().advance(9);
        assert_eq!(store.get("key").unwrap().unwrap().meta, meta);
        assert_eq!(store.len(), 1);
        assert_eq!(store.purge_expired(), 0);

        store.clock().advance(1);
        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.delete("key"), Ok(false));
        assert!(store.is_empty());
        assert_eq!(put(&mut store, "key", b"fresh").version, 1);
        assert_eq!(store.get("key").unwrap().unwrap().meta.expires_at_ms, None);
    }

    #[test]
    fn zero_ttl_is_immediate_and_purge_removes_only_expired_entries() {
        let mut store = store();
        let meta = put_with_ttl(&mut store, "instant", 0);
        put_with_ttl(&mut store, "later", 5);
        put(&mut store, "permanent", b"");

        assert_eq!(meta.expires_at_ms, Some(100));
        assert_eq!(store.get("instant"), Ok(None));
        assert_eq!(store.len(), 2);
        assert_eq!(store.purge_expired(), 1);

        store.clock().set(99);
        assert_eq!(store.get("instant"), Ok(None));

        store.clock().set(105);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(keys(store.scan_prefix("", None)), ["permanent"]);
    }

    #[test]
    fn clock_advance_and_deadline_saturate() {
        let mut store = store();
        store.clock().set(u64::MAX - 1);

        assert_eq!(
            put_with_ttl(&mut store, "key", 10).expires_at_ms,
            Some(u64::MAX)
        );
        assert!(store.get("key").unwrap().is_some());

        store.clock().advance(10);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert_eq!(store.get("key"), Ok(None));
    }

    #[test]
    fn purge_removes_only_innermost_writes_and_preserves_deletes() {
        let mut store = store();
        put_with_ttl(&mut store, "base-expired", 0);
        put(&mut store, "shadowed", b"base");
        put(&mut store, "deleted", b"base");

        store.begin();
        put_with_ttl(&mut store, "parent-expired", 0);
        store.begin();
        put_with_ttl(&mut store, "shadowed", 0);
        put_with_ttl(&mut store, "inner-expired", 0);
        store.delete("deleted").unwrap();

        assert_eq!(store.get("shadowed"), Ok(None));
        assert!(store.is_empty());
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(keys(store.scan_prefix("", None)), ["shadowed"]);
        assert_eq!(store.get("deleted"), Ok(None));

        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
        store.commit().unwrap();
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("deleted"), Ok(None));
    }
}

mod conditions {
    use super::*;

    #[test]
    fn only_if_absent_accepts_missing_and_expired_keys() {
        let mut store = store();
        let options = SetOptions {
            only_if_absent: true,
            ..SetOptions::default()
        };
        put_with_ttl(&mut store, "expired", 0);

        for key in ["missing", "expired"] {
            assert_eq!(store.set(key, vec![1], options.clone()).unwrap().version, 1);
            assert_eq!(
                store.set(key, vec![2], options.clone()),
                Err(StoreError::KeyAlreadyExists { key: key.into() })
            );
            assert_eq!(store.get(key).unwrap().unwrap().value, [1]);
        }
    }

    #[test]
    fn only_if_present_rejects_missing_and_expired_keys() {
        let mut store = store();
        let options = SetOptions {
            only_if_present: true,
            ..SetOptions::default()
        };
        put_with_ttl(&mut store, "expired", 0);
        put(&mut store, "live", b"");

        for key in ["missing", "expired"] {
            assert_eq!(
                store.set(key, vec![], options.clone()),
                Err(StoreError::KeyNotFound { key: key.into() })
            );
        }

        assert_eq!(store.set("live", vec![2], options).unwrap().version, 2);
    }

    #[test]
    fn checks_version_after_presence_constraints() {
        let mut store = store();
        put_with_ttl(&mut store, "expired", 0);
        put(&mut store, "live", b"original");

        let both = SetOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(99),
            ..SetOptions::default()
        };

        assert_eq!(
            store.set("live", vec![], both.clone()),
            Err(StoreError::KeyAlreadyExists { key: "live".into() })
        );
        for key in ["missing", "expired"] {
            assert_eq!(
                store.set(key, vec![], both.clone()),
                Err(StoreError::KeyNotFound { key: key.into() })
            );
        }

        let versioned = SetOptions {
            expected_version: Some(2),
            ..SetOptions::default()
        };

        for key in ["missing", "expired"] {
            assert_eq!(
                store.set(key, vec![], versioned.clone()),
                Err(mismatch(key, 2, None))
            );
        }
        assert_eq!(
            store.set("live", vec![], versioned),
            Err(mismatch("live", 2, Some(1)))
        );
        assert_eq!(store.get("live").unwrap().unwrap().value, b"original");

        let matching = SetOptions {
            only_if_present: true,
            expected_version: Some(1),
            ..SetOptions::default()
        };
        assert_eq!(store.set("live", vec![2], matching).unwrap().version, 2);
    }

    #[test]
    fn conditional_delete_requires_a_matching_live_version() {
        let mut store = store();
        put_with_ttl(&mut store, "expired", 0);
        put(&mut store, "live", b"");

        assert_eq!(
            store.delete_if_version("live", 2),
            Err(mismatch("live", 2, Some(1)))
        );
        for key in ["missing", "expired"] {
            assert_eq!(store.delete_if_version(key, 1), Err(mismatch(key, 1, None)));
        }

        assert_eq!(store.delete_if_version("live", 1), Ok(true));
        assert_eq!(
            store.delete_if_version("live", 1),
            Err(mismatch("live", 1, None))
        );
    }

    #[test]
    fn conditions_use_the_current_transaction_view() {
        let mut store = store();
        put(&mut store, "key", b"base");

        store.begin();
        put(&mut store, "key", b"parent");
        store.begin();
        assert_eq!(store.delete_if_version("key", 2), Ok(true));

        let options = SetOptions {
            only_if_absent: true,
            ..SetOptions::default()
        };
        assert_eq!(store.set("key", vec![], options).unwrap().version, 1);

        store.rollback().unwrap();
        assert_eq!(store.get("key").unwrap().unwrap().meta.version, 2);
    }
}

mod scans {
    use super::*;

    #[test]
    fn returns_lexicographically_ordered_live_matches_up_to_the_limit() {
        let mut store = store();
        for key in ["p/é", "other", "p/b", "p", "p/a", "q"] {
            put(&mut store, key, b"");
        }
        put_with_ttl(&mut store, "p/0", 0);

        assert_eq!(
            keys(store.scan_prefix("", None)),
            ["other", "p", "p/a", "p/b", "p/é", "q"]
        );
        assert_eq!(keys(store.scan_prefix("p/", None)), ["p/a", "p/b", "p/é"]);
        assert_eq!(keys(store.scan_prefix("p/", Some(2))), ["p/a", "p/b"]);
        assert!(store.scan_prefix("p/", Some(0)).is_empty());
        assert!(store.scan_prefix("missing", None).is_empty());
    }

    #[test]
    fn merges_nested_writes_deletes_and_expired_shadows() {
        let mut store = store();
        for key in ["p/a", "p/b", "p/c", "other"] {
            put(&mut store, key, b"base");
        }

        store.begin();
        put(&mut store, "p/b", b"outer");
        put(&mut store, "p/d", b"new");
        store.delete("p/a").unwrap();
        store.begin();
        put(&mut store, "p/b", b"inner");
        put_with_ttl(&mut store, "p/c", 0);

        let entries = store.scan_prefix("p/", Some(2));
        assert_eq!(entries[0].value, b"inner");
        assert_eq!(entries[0].meta.version, 3);
        assert_eq!(keys(entries), ["p/b", "p/d"]);
        assert_eq!(store.get("p/c"), Ok(None));
        assert_eq!(store.len(), 3);
    }
}

mod transactions {
    use super::*;

    #[test]
    fn rejects_commit_and_rollback_without_a_transaction() {
        let mut store = store();

        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    }

    #[test]
    fn single_transaction_reads_its_changes_and_can_rollback() {
        let mut store = store();
        put(&mut store, "key", b"original");

        store.begin();
        assert_eq!(store.tx_depth(), 1);
        store.delete("key").unwrap();
        assert_eq!(store.get("key"), Ok(None));
        assert!(store.is_empty());

        assert_eq!(put(&mut store, "key", b"replacement").version, 1);
        assert_eq!(store.get("key").unwrap().unwrap().value, b"replacement");

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("key").unwrap().unwrap().value, b"original");
    }

    #[test]
    fn inner_commit_is_discarded_by_outer_rollback() {
        let mut store = store();
        put(&mut store, "base", b"original");

        store.begin();
        put(&mut store, "base", b"outer");
        store.begin();
        assert_eq!(store.tx_depth(), 2);
        store.delete("base").unwrap();
        put(&mut store, "new", b"inner");

        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 1);
        assert_eq!(keys(store.scan_prefix("", None)), ["new"]);

        store.rollback().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(keys(store.scan_prefix("", None)), ["base"]);
        assert_eq!(store.get("base").unwrap().unwrap().value, b"original");
    }

    #[test]
    fn inner_rollback_preserves_outer_commit() {
        let mut store = store();
        put(&mut store, "base", b"original");

        store.begin();
        put(&mut store, "base", b"outer");
        store.begin();
        store.delete("base").unwrap();
        put(&mut store, "new", b"inner");

        store.rollback().unwrap();
        assert_eq!(store.get("base").unwrap().unwrap().value, b"outer");
        store.commit().unwrap();
        assert_eq!(store.tx_depth(), 0);
        assert_eq!(store.get("base").unwrap().unwrap().meta.version, 2);
        assert_eq!(store.get("new"), Ok(None));
    }

    #[test]
    fn commits_three_layers_with_versions_and_absolute_expiry() {
        let mut store = store();
        put(&mut store, "remove", b"base");

        store.begin();
        put(&mut store, "key", b"outer");
        store.begin();
        put(&mut store, "key", b"middle");
        put_with_ttl(&mut store, "temporary", 10);
        store.begin();
        put(&mut store, "key", b"inner");
        store.delete("remove").unwrap();
        assert_eq!(store.tx_depth(), 3);

        store.clock().advance(5);
        for depth in [2, 1, 0] {
            store.commit().unwrap();
            assert_eq!(store.tx_depth(), depth);
            assert_eq!(keys(store.scan_prefix("", None)), ["key", "temporary"]);
        }

        let entry = store.get("key").unwrap().unwrap();
        assert_eq!(entry.meta.version, 3);
        assert_eq!(entry.value, b"inner");
        assert_eq!(
            store.get("temporary").unwrap().unwrap().meta.expires_at_ms,
            Some(110)
        );

        store.clock().advance(5);
        assert_eq!(store.get("temporary"), Ok(None));
    }
}

mod support_types {
    use super::*;

    #[test]
    fn system_clock_reports_unix_epoch_milliseconds() {
        assert!(SystemClock.now_ms() >= 1_000_000_000_000);
    }

    #[test]
    fn errors_display_their_context() {
        assert_eq!(StoreError::EmptyKey.to_string(), "key must not be empty");
        assert_eq!(
            StoreError::NoActiveTransaction.to_string(),
            "no active transaction"
        );
        assert_eq!(
            mismatch("key", 3, Some(1)).to_string(),
            "version mismatch for key \"key\": expected 3, found 1"
        );
        assert_eq!(
            mismatch("key", 3, None).to_string(),
            "version mismatch for key \"key\": expected 3, key is absent"
        );
        assert_eq!(
            StoreError::KeyAlreadyExists { key: "key".into() }.to_string(),
            "key \"key\" already exists"
        );
        assert_eq!(
            StoreError::KeyNotFound { key: "key".into() }.to_string(),
            "key \"key\" not found"
        );
    }
}
