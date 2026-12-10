use p2_kv_store::{Clock, EntryMeta, KvError, KvStore, ManualClock, WriteOptions};

const START_MS: u64 = 1_000;

fn new_store() -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(START_MS))
}

fn ttl(ms: u64) -> WriteOptions {
    WriteOptions::default().ttl_ms(ms)
}

mod expiry_boundary {
    use super::*;

    #[test]
    fn write_with_ttl_returns_now_plus_ttl() {
        let mut store = new_store();

        let meta = store.set_with("k", "v", ttl(100)).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: Some(START_MS + 100),
            }
        );
        assert_eq!(
            store.get("k").unwrap().unwrap().expires_at,
            Some(START_MS + 100)
        );
    }

    #[test]
    fn write_without_ttl_never_expires() {
        let mut store = new_store();

        let meta = store.set("k", "v").unwrap();
        store.clock().set(u64::MAX);

        assert_eq!(meta.expires_at, None);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v".to_vec());
    }

    #[test]
    fn entry_is_visible_one_ms_before_expiry() {
        let mut store = new_store();
        store.set_with("k", "v", ttl(100)).unwrap();

        store.clock().advance(99);

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"v".to_vec());
        assert_eq!(entry.version, 1);
    }

    #[test]
    fn entry_is_invisible_exactly_at_expiry() {
        let mut store = new_store();
        store.set_with("k", "v", ttl(100)).unwrap();

        store.clock().set(START_MS + 100);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn entry_stays_invisible_after_expiry() {
        let mut store = new_store();
        store.set_with("k", "v", ttl(100)).unwrap();

        store.clock().advance(5_000);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let mut store = new_store();

        let meta = store.set_with("k", "v", ttl(0)).unwrap();

        assert_eq!(meta.expires_at, Some(START_MS));
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn clock_shared_with_a_clone_drives_expiry() {
        let clock = ManualClock::new(START_MS);
        let mut store = KvStore::with_clock(clock.clone());
        store.set_with("k", "v", ttl(10)).unwrap();

        clock.advance(10);

        assert_eq!(store.clock().now_ms(), START_MS + 10);
        assert_eq!(store.get("k").unwrap(), None);
    }
}

mod ttl_saturation {
    use super::*;

    #[test]
    fn expiry_saturates_at_u64_max() {
        let mut store = new_store();
        store.clock().set(u64::MAX - 5);

        let meta = store.set_with("k", "v", ttl(100)).unwrap();

        assert_eq!(meta.expires_at, Some(u64::MAX));
        assert!(store.get("k").unwrap().is_some());
    }

    #[test]
    fn saturated_expiry_is_reached_at_u64_max() {
        let mut store = new_store();
        store.clock().set(u64::MAX - 5);
        store.set_with("k", "v", ttl(u64::MAX)).unwrap();

        store.clock().advance(u64::MAX);

        assert_eq!(store.clock().now_ms(), u64::MAX);
        assert_eq!(store.get("k").unwrap(), None);
    }
}

mod recreate_after_expiry {
    use super::*;

    #[test]
    fn recreating_expired_key_resets_version_to_one() {
        let mut store = new_store();
        store.set_with("k", "v1", ttl(100)).unwrap();
        store.set_with("k", "v2", ttl(100)).unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().version, 2);

        store.clock().advance(100);
        let meta = store.set("k", "v3").unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: None
            }
        );
        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.version, 1);
        assert_eq!(entry.value, b"v3".to_vec());
        assert_eq!(entry.expires_at, None);
    }

    #[test]
    fn overwriting_live_key_with_ttl_increments_version_and_replaces_expiry() {
        let mut store = new_store();
        store.set_with("k", "v1", ttl(100)).unwrap();
        store.clock().advance(50);

        let meta = store.set_with("k", "v2", ttl(100)).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 2,
                expires_at: Some(START_MS + 150),
            }
        );
    }

    #[test]
    fn overwriting_without_ttl_clears_expiry() {
        let mut store = new_store();
        store.set_with("k", "v1", ttl(100)).unwrap();

        store.set("k", "v2").unwrap();
        store.clock().advance(1_000);

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.version, 2);
        assert_eq!(entry.expires_at, None);
    }

    #[test]
    fn recreating_key_expired_inside_transaction_resets_version_to_one() {
        let mut store = new_store();
        store.set("k", "base").unwrap();
        store.begin();
        store.set_with("k", "tx", ttl(10)).unwrap();

        store.clock().advance(10);
        let meta = store.set("k", "again").unwrap();

        assert_eq!(meta.version, 1);
    }
}

mod expired_entries_look_absent {
    use super::*;

    fn store_with_expired_and_live() -> KvStore<ManualClock> {
        let mut store = new_store();
        store.set_with("a/expired", "x", ttl(10)).unwrap();
        store.set("a/live", "y").unwrap();
        store.set_with("b/expired", "z", ttl(10)).unwrap();
        store.clock().advance(10);
        store
    }

    #[test]
    fn get_returns_none() {
        let store = store_with_expired_and_live();

        assert_eq!(store.get("a/expired").unwrap(), None);
        assert_eq!(store.get("b/expired").unwrap(), None);
    }

    #[test]
    fn scan_prefix_skips_expired() {
        let store = store_with_expired_and_live();

        let keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();

        assert_eq!(keys, vec!["a/live".to_owned()]);
        assert!(store.scan_prefix("b/", None).is_empty());
    }

    #[test]
    fn scan_prefix_limit_counts_only_live_entries() {
        let mut store = new_store();
        store.set_with("a", "x", ttl(10)).unwrap();
        store.set("b", "y").unwrap();
        store.set("c", "z").unwrap();
        store.clock().advance(10);

        let keys: Vec<String> = store
            .scan_prefix("", Some(1))
            .into_iter()
            .map(|entry| entry.key)
            .collect();

        assert_eq!(keys, vec!["b".to_owned()]);
    }

    #[test]
    fn len_and_is_empty_exclude_expired() {
        let store = store_with_expired_and_live();

        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
    }

    #[test]
    fn is_empty_when_every_entry_expired() {
        let mut store = new_store();
        store.set_with("k", "v", ttl(10)).unwrap();
        assert!(!store.is_empty());

        store.clock().advance(10);

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn delete_returns_false() {
        let mut store = store_with_expired_and_live();

        assert!(!store.delete("a/expired").unwrap());
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn delete_if_version_reports_absent_version() {
        let mut store = store_with_expired_and_live();

        let err = store.delete_if_version("a/expired", 1).unwrap_err();

        assert_eq!(
            err,
            KvError::VersionMismatch {
                key: "a/expired".to_owned(),
                expected: 1,
                actual: None,
            }
        );
    }

    #[test]
    fn expired_entries_inside_transaction_look_absent() {
        let mut store = new_store();
        store.set("k", "base").unwrap();
        store.begin();
        store.set_with("k", "tx", ttl(10)).unwrap();

        store.clock().advance(10);

        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert!(!store.delete("k").unwrap());
    }
}

mod purge_outside_transaction {
    use super::*;

    #[test]
    fn returns_number_of_expired_entries_removed() {
        let mut store = new_store();
        store.set_with("a", "1", ttl(10)).unwrap();
        store.set_with("b", "2", ttl(20)).unwrap();
        store.set_with("c", "3", ttl(30)).unwrap();
        store.set("d", "4").unwrap();

        store.clock().advance(20);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn returns_zero_when_nothing_expired() {
        let mut store = new_store();
        store.set_with("a", "1", ttl(10)).unwrap();
        store.set("b", "2").unwrap();

        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn returns_zero_on_empty_store() {
        let mut store = new_store();

        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn second_purge_removes_nothing() {
        let mut store = new_store();
        store.set_with("a", "1", ttl(10)).unwrap();
        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn keeps_live_entries_intact() {
        let mut store = new_store();
        store.set_with("a", "1", ttl(10)).unwrap();
        store.set_with("b", "2", ttl(100)).unwrap();
        let live_before = store.get("b").unwrap();

        store.clock().advance(10);
        store.purge_expired();

        assert_eq!(store.get("b").unwrap(), live_before);
    }
}

mod purge_inside_transaction {
    use super::*;

    #[test]
    fn counts_only_innermost_transaction_entries() {
        let mut store = new_store();
        store.set_with("base", "b", ttl(10)).unwrap();
        store.begin();
        store.set_with("outer", "o", ttl(10)).unwrap();
        store.begin();
        store.set_with("inner1", "i", ttl(10)).unwrap();
        store.set_with("inner2", "i", ttl(10)).unwrap();
        store.set("inner_live", "i").unwrap();

        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn leaves_outer_scopes_untouched() {
        let mut store = new_store();
        store.set_with("base", "b", ttl(10)).unwrap();
        store.begin();
        store.set_with("inner", "i", ttl(10)).unwrap();
        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 1);
        store.rollback().unwrap();

        assert_eq!(store.purge_expired(), 1);
    }

    #[test]
    fn does_not_reveal_shadowed_outer_entry() {
        let mut store = new_store();
        store.set("k", "base").unwrap();
        store.begin();
        store.set_with("k", "tx", ttl(10)).unwrap();
        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 1);

        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn does_not_reveal_entry_shadowed_by_outer_transaction() {
        let mut store = new_store();
        store.set("k", "base").unwrap();
        store.begin();
        store.set("k", "outer").unwrap();
        store.begin();
        store.set_with("k", "inner", ttl(10)).unwrap();
        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 1);

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn shadowed_entry_stays_hidden_after_commit() {
        let mut store = new_store();
        store.set("k", "base").unwrap();
        store.begin();
        store.set_with("k", "tx", ttl(10)).unwrap();
        store.clock().advance(10);
        store.purge_expired();

        store.commit().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn rollback_after_purge_restores_outer_entry() {
        let mut store = new_store();
        store.set("k", "base").unwrap();
        store.begin();
        store.set_with("k", "tx", ttl(10)).unwrap();
        store.clock().advance(10);
        store.purge_expired();

        store.rollback().unwrap();

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"base".to_vec());
        assert_eq!(entry.version, 1);
    }

    #[test]
    fn ignores_expired_entries_in_outer_scopes() {
        let mut store = new_store();
        store.set_with("a", "1", ttl(10)).unwrap();
        store.set_with("b", "2", ttl(10)).unwrap();
        store.begin();
        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 0);
    }
}
