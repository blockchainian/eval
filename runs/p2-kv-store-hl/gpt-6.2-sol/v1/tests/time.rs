mod clock {
    use p2_kv_store::KvStore;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn reads_unix_time() {
        let epoch_ms = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_or(0, |duration| duration.as_millis())
        };

        let before = epoch_ms();
        let observed = u128::from(KvStore::new().now_ms());
        let after = epoch_ms();

        assert!((before.min(after)..=before.max(after)).contains(&observed));
    }

    #[test]
    fn adjusts_time_through_a_shared_reference_with_saturation() {
        let store = KvStore::with_manual_time(7);
        let shared = &store;
        assert_eq!(shared.now_ms(), 7);
        assert_eq!(shared.advance_time(5), 12);

        shared.set_time(u64::MAX - 1);
        assert_eq!(shared.advance_time(5), u64::MAX);
        assert_eq!(shared.now_ms(), u64::MAX);

        shared.set_time(0);
        assert_eq!(shared.now_ms(), 0);
    }
}

mod expiration {
    use p2_kv_store::{KvStore, WriteMetadata, WriteOptions};

    #[test]
    fn expires_at_the_boundary_and_restarts_the_version() {
        let mut store = KvStore::with_manual_time(100);
        store.put("key", b"first").unwrap();
        let metadata = store
            .put_with_options(
                "key",
                b"second",
                WriteOptions {
                    ttl_ms: Some(10),
                    ..WriteOptions::default()
                },
            )
            .unwrap();
        assert_eq!(
            metadata,
            WriteMetadata {
                version: 2,
                expires_at: Some(110),
            }
        );

        store.advance_time(9);
        assert_eq!(store.get("key").unwrap().unwrap().value, b"second");
        assert_eq!(store.len(), 1);
        store.advance_time(1);
        assert_eq!(store.get("key").unwrap(), None);
        assert!(store.scan_prefix("", None).is_empty());
        assert!(store.is_empty());
        assert!(!store.delete("key").unwrap());

        let new = store.put("key", b"new").unwrap();
        assert_eq!(new.version, 1);
        assert_eq!(new.expires_at, None);
        store.set_time(u64::MAX);
        assert_eq!(store.get("key").unwrap().unwrap().value, b"new");
    }

    #[test]
    fn expires_immediately_with_a_zero_ttl_and_saturates_expiration() {
        let mut store = KvStore::with_manual_time(u64::MAX - 1);
        for (key, ttl_ms, expected_expiry) in
            [("zero", 0, u64::MAX - 1), ("overflow", 10, u64::MAX)]
        {
            let metadata = store
                .put_with_options(
                    key,
                    b"value",
                    WriteOptions {
                        ttl_ms: Some(ttl_ms),
                        ..WriteOptions::default()
                    },
                )
                .unwrap();
            assert_eq!(metadata.expires_at, Some(expected_expiry));
        }

        assert_eq!(store.get("zero").unwrap(), None);
        assert!(store.get("overflow").unwrap().is_some());
        store.advance_time(1);
        assert!(store.is_empty());
    }

    #[test]
    fn removes_only_expired_entries_and_counts_them_once() {
        let mut store = KvStore::with_manual_time(20);
        for (key, ttl_ms) in [
            ("short", Some(2)),
            ("zero", Some(0)),
            ("long", Some(5)),
            ("persistent", None),
        ] {
            store
                .put_with_options(
                    key,
                    [],
                    WriteOptions {
                        ttl_ms,
                        ..WriteOptions::default()
                    },
                )
                .unwrap();
        }

        store.set_time(22);
        assert_eq!(store.cleanup_expired(), 2);
        assert_eq!(store.cleanup_expired(), 0);
        assert_eq!(store.len(), 2);
        store.set_time(20);
        assert_eq!(store.get("short").unwrap(), None);
        assert_eq!(store.get("zero").unwrap(), None);
        assert!(store.get("persistent").unwrap().is_some());
        assert!(store.get("long").unwrap().is_some());
    }
}
