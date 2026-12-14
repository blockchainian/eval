use p2_kv_store::{Clock, Entry, KvStore, ManualClock, StoreError, WriteOptions};

mod entries {
    use super::*;

    #[test]
    fn track_bytes_versions_and_live_count_per_key() {
        let mut store = KvStore::new();
        assert!(store.is_empty());
        assert_eq!(store.get("猫").unwrap(), None);

        let first = store.put("猫", vec![0, 255, 128]).unwrap();
        assert_eq!(
            first,
            Entry {
                key: "猫".into(),
                value: vec![0, 255, 128],
                version: 1,
                expires_at_ms: None,
            }
        );
        assert_eq!(store.get("猫").unwrap(), Some(first));
        let second = store.put("猫", vec![]).unwrap();
        assert_eq!(second.version, 2);
        assert_eq!(store.get("猫").unwrap(), Some(second));
        assert_eq!(store.put("dog", vec![1]).unwrap().version, 1);
        assert_eq!(store.len(), 2);

        assert!(store.delete("猫").unwrap());
        assert!(!store.delete("猫").unwrap());
        assert_eq!(store.len(), 1);
        assert_eq!(store.put("猫", vec![]).unwrap().version, 1);
    }
}

mod time {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn ttl(ms: u64) -> WriteOptions {
        WriteOptions {
            ttl_ms: Some(ms),
            ..Default::default()
        }
    }

    #[test]
    fn read_system_time_in_epoch_milliseconds() {
        let now = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_millis()
        };
        let before = now();
        let stamp = KvStore::new().clock().now_ms();
        assert!((before..=now()).contains(&u128::from(stamp)));
    }

    #[test]
    fn expire_at_the_exact_deadline_and_restart_versions() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        store.put("k", vec![]).unwrap();
        let entry = store.put_with_options("k", vec![2], ttl(10)).unwrap();
        assert_eq!(entry.expires_at_ms, Some(110));
        assert_eq!(entry.version, 2);

        let view = &store;
        view.clock().advance_ms(9);
        assert_eq!(view.get("k").unwrap(), Some(entry));
        assert!(!view.is_empty());
        view.clock().advance_ms(1);
        assert_eq!(view.get("k").unwrap(), None);
        assert_eq!(view.len(), 0);
        assert!(view.is_empty());
        assert!(!store.delete("k").unwrap());
        assert_eq!(store.put("k", vec![]).unwrap().version, 1);
    }

    #[test]
    fn purge_expired_entries_once_and_clear_ttl_on_overwrite() {
        let mut store = KvStore::with_clock(ManualClock::new(1));
        for key in ["a", "b"] {
            store.put_with_options(key, vec![], ttl(5)).unwrap();
        }
        let kept = store.put("b", vec![3]).unwrap();
        assert_eq!(kept.expires_at_ms, None);
        let expired = store.put_with_options("c", vec![], ttl(0)).unwrap();
        assert_eq!(expired.expires_at_ms, Some(1));
        assert_eq!(store.get("c").unwrap(), None);

        store.clock().set_ms(6);
        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
        store.clock().set_ms(0);
        assert_eq!(store.scan_prefix("", None), vec![kept]);
    }

    #[test]
    fn saturate_clock_and_deadline() {
        let mut store = KvStore::with_clock(ManualClock::new(u64::MAX - 1));
        let entry = store.put_with_options("k", vec![], ttl(2)).unwrap();
        assert_eq!(entry.expires_at_ms, Some(u64::MAX));
        assert_eq!(store.len(), 1);

        store.clock().advance_ms(10);
        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert!(store.is_empty());
    }
}

mod errors {
    use super::StoreError::*;

    #[test]
    fn describe_failures_with_key_and_version_context() {
        let key = "item".to_string();
        assert!(EmptyKey.to_string().contains("empty"));
        assert!(NoActiveTransaction.to_string().contains("transaction"));
        assert!(KeyAlreadyExists { key: key.clone() }
            .to_string()
            .contains("item"));
        assert!(KeyNotFound { key: key.clone() }
            .to_string()
            .contains("item"));

        for (actual, detail) in [(Some(32), "32"), (None, "absent")] {
            let error = VersionMismatch {
                key: key.clone(),
                expected: 17,
                actual,
            };
            let message = (&error as &dyn std::error::Error).to_string();
            for part in ["item", "17", detail] {
                assert!(message.contains(part));
            }
        }
    }
}
