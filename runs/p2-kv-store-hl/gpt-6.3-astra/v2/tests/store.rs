use p2_kv_store::{Clock, Entry, ManualClock, Metadata, Store, WriteOptions};

fn expire_after(ttl_ms: u64) -> WriteOptions {
    WriteOptions {
        ttl_ms: Some(ttl_ms),
        ..Default::default()
    }
}

mod entries {
    use super::*;

    #[test]
    fn track_versions_independently_and_reset_after_delete() {
        let mut store = Store::new();
        let key = "é/🦀";
        assert!(store.is_empty());
        assert_eq!(store.get(key), Ok(None));
        assert!(!store.delete(key).unwrap());

        let bytes = vec![0, 255, 128];
        assert_eq!(
            store.put(key, bytes.clone()),
            Ok(Metadata {
                version: 1,
                expires_at_ms: None
            })
        );
        assert_eq!(
            store.get(key).unwrap().unwrap(),
            &Entry {
                key: key.into(),
                value: bytes,
                version: 1,
                expires_at_ms: None,
            }
        );

        assert_eq!(store.put(key, []).unwrap().version, 2);
        assert!(store.get(key).unwrap().unwrap().value.is_empty());
        assert_eq!(store.put(" ", []).unwrap().version, 1);
        assert_eq!(store.put(key, []).unwrap().version, 3);
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        assert!(store.delete(key).unwrap());
        assert_eq!(store.get(key), Ok(None));
        assert_eq!(store.len(), 1);
        assert!(!store.delete(key).unwrap());
        assert_eq!(store.put(key, []).unwrap().version, 1);
    }
}

mod time {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn read_epoch_milliseconds_by_default() {
        let epoch_ms = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_millis()
        };
        let before = epoch_ms();
        let now = u128::from(Store::new().clock().now_ms());
        assert!((before..=epoch_ms()).contains(&now));
    }

    #[test]
    fn expire_exactly_at_deadline_and_restart_version() {
        let mut store = Store::with_clock(ManualClock::new(20));
        store.put("k", []).unwrap();
        let meta = store.put_with_options("k", [1], expire_after(5)).unwrap();
        assert_eq!(
            meta,
            Metadata {
                version: 2,
                expires_at_ms: Some(25)
            }
        );

        let view = &store;
        view.clock().advance(4);
        assert_eq!(view.clock().now_ms(), 24);
        assert_eq!(view.get("k").unwrap().unwrap().expires_at_ms, Some(25));
        assert_eq!(view.len(), 1);
        assert_eq!(view.transaction_depth(), 0);

        view.clock().set(25);
        assert_eq!(view.get("k"), Ok(None));
        assert!(view.scan_prefix("", None).is_empty());
        assert_eq!(view.len(), 0);
        assert!(view.is_empty());
        assert!(!store.delete("k").unwrap());
        assert_eq!(store.put("k", []).unwrap().version, 1);
        assert_eq!(store.cleanup_expired(), 0);
    }

    #[test]
    fn clean_only_expired_values_and_clear_ttl_on_plain_overwrite() {
        let mut store = Store::with_clock(ManualClock::new(0));
        for key in ["a", "b", "c"] {
            store.put_with_options(key, [], expire_after(2)).unwrap();
        }
        assert_eq!(store.put("c", []).unwrap().expires_at_ms, None);
        store.put_with_options("a", [], expire_after(0)).unwrap();
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.len(), 2);
        assert_eq!(store.cleanup_expired(), 1);

        store.clock().advance(2);
        store.put_with_options("d", [], expire_after(0)).unwrap();
        assert_eq!(store.cleanup_expired(), 2);
        assert_eq!(store.cleanup_expired(), 0);
        store.clock().set(0);
        assert_eq!(store.len(), 1);
        assert_eq!(store.get("c").unwrap().unwrap().version, 2);
    }

    #[test]
    fn saturate_both_deadline_and_clock() {
        let mut store = Store::with_clock(ManualClock::new(u64::MAX - 1));
        let meta = store.put_with_options("x", [], expire_after(10)).unwrap();
        assert_eq!(meta.expires_at_ms, Some(u64::MAX));
        assert!(!store.is_empty());

        store.clock().advance(10);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert!(store.is_empty());
        store.put("x", []).unwrap();
        assert_eq!(store.len(), 1);
    }
}

mod scans {
    use super::*;

    #[test]
    fn order_full_entries_and_limit_after_filtering() {
        let mut store = Store::with_clock(ManualClock::default());
        for key in ["aé", "b", "a2", "a10", "a", "A"] {
            store.put(key, key.as_bytes()).unwrap();
        }
        store.put_with_options("a0", [], expire_after(0)).unwrap();

        let expected = |keys: &[&str]| {
            keys.iter()
                .map(|key| store.get(key).unwrap().unwrap().clone())
                .collect::<Vec<_>>()
        };
        assert_eq!(
            store.scan_prefix("", None),
            expected(&["A", "a", "a10", "a2", "aé", "b"])
        );
        assert_eq!(store.scan_prefix("a", Some(2)), expected(&["a", "a10"]));
        assert_eq!(
            store.scan_prefix("a", Some(20)),
            expected(&["a", "a10", "a2", "aé"])
        );
        assert!(store.scan_prefix("", Some(0)).is_empty());
        assert!(store.scan_prefix("aa", None).is_empty());
    }
}
