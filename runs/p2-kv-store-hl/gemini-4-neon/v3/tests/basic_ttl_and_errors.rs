use p2_kv_store::{Clock, Entry, KvError, KvStore, ManualClock, WriteMetadata, WriteOptions};

mod basic_operations {
    use super::*;

    #[test]
    fn writes_and_reads_arbitrary_binary_values() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        let binary_payload = vec![0x00, 0x01, 0xFF, 0x00, 0x7F, 0x80, b'a', 0x00];

        let binary_meta = store
            .put("bin:data", binary_payload.clone())
            .expect("binary put should succeed");
        let empty_meta = store
            .put("bin:empty", Vec::<u8>::new())
            .expect("empty slice put should succeed");

        assert_eq!(
            binary_meta,
            WriteMetadata {
                version: 1,
                expires_at: None,
            }
        );
        assert_eq!(
            empty_meta,
            WriteMetadata {
                version: 1,
                expires_at: None,
            }
        );

        let binary_entry = store
            .get("bin:data")
            .expect("get binary key should succeed");
        let empty_entry = store
            .get("bin:empty")
            .expect("get empty value key should succeed");
        let absent_entry = store.get("bin:missing").expect("get absent key should succeed");

        assert_eq!(
            binary_entry,
            Some(Entry {
                key: "bin:data".to_string(),
                value: binary_payload,
                version: 1,
                expires_at: None,
            })
        );
        assert_eq!(
            empty_entry,
            Some(Entry {
                key: "bin:empty".to_string(),
                value: Vec::new(),
                version: 1,
                expires_at: None,
            })
        );
        assert_eq!(absent_entry, None);
    }

    #[test]
    fn increments_version_on_overwrite() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        let v1 = store.put("counter", b"one".to_vec()).expect("first put");
        let v2 = store.put("counter", b"two".to_vec()).expect("second put");
        let v3 = store.put("counter", b"three".to_vec()).expect("third put");

        assert_eq!(v1.version, 1);
        assert_eq!(v2.version, 2);
        assert_eq!(v3.version, 3);

        let entry = store
            .get("counter")
            .expect("get should succeed")
            .expect("entry should exist");

        assert_eq!(entry.version, 3);
        assert_eq!(entry.value, b"three");
    }

    #[test]
    fn deletes_live_keys_and_resets_version_on_recreate() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        assert!(!store.delete("missing").expect("delete absent key"));

        store.put("item", b"v1".to_vec()).expect("put v1");
        store.put("item", b"v2".to_vec()).expect("put v2");

        let deleted_first = store.delete("item").expect("delete live key");
        let deleted_second = store.delete("item").expect("delete already deleted key");

        assert!(deleted_first);
        assert!(!deleted_second);
        assert_eq!(store.get("item").expect("get after delete"), None);

        let recreated = store.put("item", b"fresh".to_vec()).expect("recreate key");

        assert_eq!(recreated.version, 1);

        let entry = store
            .get("item")
            .expect("get recreated key")
            .expect("recreated entry should exist");

        assert_eq!(
            entry,
            Entry {
                key: "item".to_string(),
                value: b"fresh".to_vec(),
                version: 1,
                expires_at: None,
            }
        );
    }

    #[test]
    fn tracks_live_count_and_emptiness_through_lifecycle() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        assert!(store.is_empty());
        assert_eq!(store.count(), 0);

        store.put("a", b"1".to_vec()).expect("put a");
        store.put("b", b"2".to_vec()).expect("put b");

        assert!(!store.is_empty());
        assert_eq!(store.count(), 2);

        store.put("a", b"1-updated".to_vec()).expect("overwrite a");

        assert_eq!(store.count(), 2);

        assert!(store.delete("a").expect("delete a"));

        assert!(!store.is_empty());
        assert_eq!(store.count(), 1);

        assert!(store.delete("b").expect("delete b"));

        assert!(store.is_empty());
        assert_eq!(store.count(), 0);
    }

    #[test]
    fn supports_queries_and_clock_controls_through_immutable_reference() {
        let mut store = KvStore::with_clock(ManualClock::new(500));

        store
            .put_with_options(
                "user:1",
                b"alice".to_vec(),
                WriteOptions::default().with_ttl_ms(100),
            )
            .expect("put user:1");
        store.put("user:2", b"bob".to_vec()).expect("put user:2");
        store.begin();

        let store_ref: &KvStore<ManualClock> = &store;

        assert_eq!(store_ref.clock().now_ms(), 500);
        assert_eq!(store_ref.transaction_depth(), 1);
        assert!(!store_ref.is_empty());
        assert_eq!(store_ref.count(), 2);
        assert_eq!(
            store_ref
                .get("user:1")
                .expect("get via &KvStore")
                .map(|entry| entry.value),
            Some(b"alice".to_vec())
        );
        assert_eq!(store_ref.scan_prefix("user:", None).len(), 2);

        let advanced = store_ref.clock().advance(100);

        assert_eq!(advanced, 600);
        assert_eq!(store_ref.clock().now_ms(), 600);
        assert_eq!(store_ref.get("user:1").expect("expired get"), None);
        assert_eq!(store_ref.count(), 1);
        assert_eq!(store_ref.scan_prefix("user:", None).len(), 1);

        store_ref.clock().set(550);

        assert_eq!(store_ref.clock().now_ms(), 550);
        assert!(store_ref.get("user:1").expect("get after rewind").is_some());
        assert_eq!(store_ref.count(), 2);
    }
}

mod key_validation {
    use super::*;

    #[test]
    fn rejects_empty_key_across_all_keyed_operations() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        assert_eq!(store.get(""), Err(KvError::EmptyKey));
        assert_eq!(store.put("", b"val".to_vec()), Err(KvError::EmptyKey));
        assert_eq!(
            store.put_with_options("", b"val".to_vec(), WriteOptions::default()),
            Err(KvError::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(KvError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
    }

    #[test]
    fn prioritizes_empty_key_error_over_conditional_write_options() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        let only_if_present = WriteOptions::default().with_only_if_present();
        let only_if_absent = WriteOptions::default().with_only_if_absent();
        let expected_version = WriteOptions::default().with_expected_version(1);
        let combined = WriteOptions::default()
            .with_only_if_absent()
            .with_only_if_present()
            .with_expected_version(99)
            .with_ttl_ms(1_000);

        assert_eq!(
            store.put_with_options("", b"v".to_vec(), only_if_present),
            Err(KvError::EmptyKey)
        );
        assert_eq!(
            store.put_with_options("", b"v".to_vec(), only_if_absent),
            Err(KvError::EmptyKey)
        );
        assert_eq!(
            store.put_with_options("", b"v".to_vec(), expected_version),
            Err(KvError::EmptyKey)
        );
        assert_eq!(
            store.put_with_options("", b"v".to_vec(), combined),
            Err(KvError::EmptyKey)
        );
    }
}

mod ttl_and_expiration {
    use super::*;

    #[test]
    fn keeps_entry_live_before_expiry_with_exact_expires_at() {
        let mut store = KvStore::with_clock(ManualClock::new(1_000));

        let meta = store
            .put_with_options(
                "session:1",
                b"token".to_vec(),
                WriteOptions::default().with_ttl_ms(250),
            )
            .expect("put with ttl");

        assert_eq!(
            meta,
            WriteMetadata {
                version: 1,
                expires_at: Some(1_250),
            }
        );

        store.clock().set(1_249);

        let entry = store
            .get("session:1")
            .expect("get before expiry")
            .expect("entry should still be live at expires_at - 1");

        assert_eq!(
            entry,
            Entry {
                key: "session:1".to_string(),
                value: b"token".to_vec(),
                version: 1,
                expires_at: Some(1_250),
            }
        );
        assert_eq!(store.count(), 1);
        assert!(!store.is_empty());
    }

    #[test]
    fn expires_entry_at_exact_boundary_across_all_read_and_delete_apis() {
        let mut store = KvStore::with_clock(ManualClock::new(1_000));

        store
            .put_with_options(
                "ephemeral:1",
                b"temp".to_vec(),
                WriteOptions::default().with_ttl_ms(500),
            )
            .expect("put with ttl");

        store.clock().set(1_500);

        assert_eq!(store.get("ephemeral:1").expect("get at boundary"), None);
        assert_eq!(store.count(), 0);
        assert!(store.is_empty());
        assert!(store.scan_prefix("ephemeral:", None).is_empty());
        assert!(!store.delete("ephemeral:1").expect("delete at boundary"));
    }

    #[test]
    fn expires_immediately_when_ttl_is_zero() {
        let mut store = KvStore::with_clock(ManualClock::new(2_000));

        let meta = store
            .put_with_options(
                "instant",
                b"gone".to_vec(),
                WriteOptions::default().with_ttl_ms(0),
            )
            .expect("put with zero ttl");

        assert_eq!(
            meta,
            WriteMetadata {
                version: 1,
                expires_at: Some(2_000),
            }
        );

        assert_eq!(store.get("instant").expect("get zero ttl"), None);
        assert_eq!(store.count(), 0);
        assert!(store.is_empty());
        assert!(!store.delete("instant").expect("delete zero ttl"));
    }

    #[test]
    fn resets_version_to_one_when_recreating_expired_key() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        store
            .put_with_options(
                "key",
                b"v1".to_vec(),
                WriteOptions::default().with_ttl_ms(50),
            )
            .expect("put v1");
        let v2 = store
            .put_with_options(
                "key",
                b"v2".to_vec(),
                WriteOptions::default().with_ttl_ms(50),
            )
            .expect("put v2");

        assert_eq!(v2.version, 2);

        store.clock().advance(50);

        assert_eq!(store.get("key").expect("get expired key"), None);

        let recreated = store.put("key", b"v1-again".to_vec()).expect("recreate");

        assert_eq!(
            recreated,
            WriteMetadata {
                version: 1,
                expires_at: None,
            }
        );

        let entry = store
            .get("key")
            .expect("get recreated")
            .expect("recreated entry should be present");

        assert_eq!(entry.version, 1);
        assert_eq!(entry.value, b"v1-again");
    }

    #[test]
    fn saturates_expires_at_at_u64_max_on_overflow() {
        let mut store = KvStore::with_clock(ManualClock::new(u64::MAX - 10));

        let meta = store
            .put_with_options(
                "far-future",
                b"stays".to_vec(),
                WriteOptions::default().with_ttl_ms(100),
            )
            .expect("put with overflowing ttl");

        assert_eq!(
            meta,
            WriteMetadata {
                version: 1,
                expires_at: Some(u64::MAX),
            }
        );

        assert!(store.get("far-future").expect("live before u64::MAX").is_some());

        store.clock().set(u64::MAX);

        assert_eq!(store.get("far-future").expect("expired at u64::MAX"), None);
    }

    #[test]
    fn purges_expired_entries_outside_transaction_and_returns_exact_count() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        store
            .put_with_options(
                "exp1",
                b"1".to_vec(),
                WriteOptions::default().with_ttl_ms(50),
            )
            .expect("put exp1");
        store
            .put_with_options(
                "exp2",
                b"2".to_vec(),
                WriteOptions::default().with_ttl_ms(100),
            )
            .expect("put exp2");
        store
            .put_with_options(
                "live",
                b"3".to_vec(),
                WriteOptions::default().with_ttl_ms(500),
            )
            .expect("put live");
        store.put("permanent", b"4".to_vec()).expect("put permanent");

        store.clock().set(200);

        let first_purge = store.purge_expired();
        let second_purge = store.purge_expired();

        assert_eq!(first_purge, 2);
        assert_eq!(second_purge, 0);
        assert_eq!(store.count(), 2);
        assert!(store.get("live").expect("live remains").is_some());
        assert!(store.get("permanent").expect("permanent remains").is_some());
    }

    #[test]
    fn purges_only_innermost_transaction_without_touching_outer_scopes_or_exposing_shadowed_keys() {
        let mut store = KvStore::with_clock(ManualClock::new(100));

        store
            .put_with_options(
                "base_expired",
                b"old".to_vec(),
                WriteOptions::default().with_ttl_ms(50),
            )
            .expect("put base_expired");
        store
            .put("shadowed_base", b"base-live".to_vec())
            .expect("put shadowed_base");

        store.begin();

        store
            .put_with_options(
                "outer_tx_expired",
                b"outer-old".to_vec(),
                WriteOptions::default().with_ttl_ms(50),
            )
            .expect("put outer_tx_expired");
        store
            .put("shadowed_outer", b"outer-live".to_vec())
            .expect("put shadowed_outer");

        store.begin();

        store
            .put_with_options(
                "inner_only_expired",
                b"inner-old".to_vec(),
                WriteOptions::default().with_ttl_ms(50),
            )
            .expect("put inner_only_expired");
        store
            .put_with_options(
                "shadowed_base",
                b"inner-shadow-base".to_vec(),
                WriteOptions::default().with_ttl_ms(50),
            )
            .expect("shadow base key with ttl");
        store
            .put_with_options(
                "shadowed_outer",
                b"inner-shadow-outer".to_vec(),
                WriteOptions::default().with_ttl_ms(50),
            )
            .expect("shadow outer tx key with ttl");
        store
            .put("inner_live", b"still-live".to_vec())
            .expect("put inner_live");

        store.clock().set(200);

        let purged_inner = store.purge_expired();

        assert_eq!(purged_inner, 3);
        assert_eq!(store.purge_expired(), 0);

        assert_eq!(
            store.get("shadowed_base").expect("shadowed base must stay hidden"),
            None
        );
        assert_eq!(
            store
                .get("shadowed_outer")
                .expect("shadowed outer must stay hidden"),
            None
        );
        assert_eq!(
            store
                .get("inner_only_expired")
                .expect("inner expired removed"),
            None
        );
        assert!(store.get("inner_live").expect("inner live remains").is_some());

        store.commit().expect("commit inner tx");

        let purged_outer = store.purge_expired();

        assert_eq!(purged_outer, 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(
            store.get("shadowed_base").expect("still deleted after commit"),
            None
        );
        assert_eq!(
            store.get("shadowed_outer").expect("still deleted after commit"),
            None
        );

        store.commit().expect("commit outer tx");

        let purged_base = store.purge_expired();

        assert_eq!(purged_base, 1);
        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.count(), 1);
        assert_eq!(
            store
                .get("inner_live")
                .expect("inner_live committed")
                .map(|entry| entry.value),
            Some(b"still-live".to_vec())
        );
    }
}

mod clock_and_errors {
    use super::*;

    #[test]
    fn system_clock_store_is_monotonic_and_supports_basic_operations() {
        let mut store = KvStore::new();

        let first = store.clock().now_ms();
        let second = store.clock().now_ms();

        assert!(first > 0);
        assert!(second >= first);

        let meta = store.put("health", b"ok".to_vec()).expect("put on system store");

        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at, None);

        let entry = store
            .get("health")
            .expect("get on system store")
            .expect("entry should exist");

        assert_eq!(entry.value, b"ok");
    }

    #[test]
    fn manual_clock_supports_init_set_advance_and_saturates_on_overflow() {
        let clock = ManualClock::new(42);

        assert_eq!(clock.now_ms(), 42);

        let after_advance = clock.advance(58);

        assert_eq!(after_advance, 100);
        assert_eq!(clock.now_ms(), 100);

        clock.set(u64::MAX - 5);

        assert_eq!(clock.now_ms(), u64::MAX - 5);

        let saturated = clock.advance(10);

        assert_eq!(saturated, u64::MAX);
        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn formats_all_kv_error_variants_for_display() {
        let empty_key = KvError::EmptyKey.to_string();
        let no_tx = KvError::NoActiveTransaction.to_string();
        let mismatch_some = KvError::VersionMismatch {
            key: "doc:1".to_string(),
            expected: 2,
            actual: Some(4),
        }
        .to_string();
        let mismatch_none = KvError::VersionMismatch {
            key: "doc:2".to_string(),
            expected: 3,
            actual: None,
        }
        .to_string();
        let already_exists = KvError::KeyAlreadyExists {
            key: "dup:key".to_string(),
        }
        .to_string();
        let not_found = KvError::KeyNotFound {
            key: "missing:key".to_string(),
        }
        .to_string();

        assert!(!empty_key.is_empty());
        assert!(empty_key.to_lowercase().contains("empty"));

        assert!(!no_tx.is_empty());
        assert!(no_tx.to_lowercase().contains("transaction"));

        assert!(mismatch_some.contains("doc:1"));
        assert!(mismatch_some.contains('2'));
        assert!(mismatch_some.contains('4'));

        assert!(mismatch_none.contains("doc:2"));
        assert!(mismatch_none.contains('3'));
        assert!(
            mismatch_none.to_lowercase().contains("none")
                || mismatch_none.to_lowercase().contains("absent")
        );

        assert!(already_exists.contains("dup:key"));
        assert!(already_exists.to_lowercase().contains("exists"));

        assert!(not_found.contains("missing:key"));
        assert!(not_found.to_lowercase().contains("not found"));
    }
}
