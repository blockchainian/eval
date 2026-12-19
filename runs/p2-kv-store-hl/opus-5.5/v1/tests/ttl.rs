use p2_kv_store::{KvError, KvStore, ManualClock, WriteOptions};

const START_MS: u64 = 1_000;

fn new_store() -> (KvStore<ManualClock>, ManualClock) {
    let clock = ManualClock::new(START_MS);
    let store = KvStore::with_clock(clock.clone());

    (store, clock)
}

fn ttl(ttl_ms: u64) -> WriteOptions {
    WriteOptions::default().ttl(ttl_ms)
}

fn value_of(store: &KvStore<ManualClock>, key: &str) -> Option<Vec<u8>> {
    store.get(key).unwrap().map(|entry| entry.value)
}

fn keys_of(store: &KvStore<ManualClock>) -> Vec<String> {
    store
        .scan("", None)
        .into_iter()
        .map(|entry| entry.key)
        .collect()
}

mod expiry_boundary {
    use super::*;

    #[test]
    fn entry_is_visible_before_expiry() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v", ttl(100)).unwrap();

        clock.advance(50);

        assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
    }

    #[test]
    fn entry_is_visible_one_millisecond_before_expires_at() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v", ttl(100)).unwrap();

        clock.advance(99);

        assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
    }

    #[test]
    fn entry_is_invisible_exactly_at_expires_at() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v", ttl(100)).unwrap();

        clock.advance(100);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn entry_stays_invisible_after_expires_at() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v", ttl(100)).unwrap();

        clock.advance(10_000);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn zero_ttl_expires_immediately() {
        let (mut store, _clock) = new_store();

        let meta = store.set_with("k", "v", ttl(0)).unwrap();

        assert_eq!(meta.expires_at, Some(START_MS));
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn entry_without_ttl_never_expires() {
        let (mut store, clock) = new_store();

        let meta = store.set("k", "v").unwrap();
        clock.set(u64::MAX);

        assert_eq!(meta.expires_at, None);
        assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
    }

    #[test]
    fn clock_set_moves_time_directly() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v", ttl(100)).unwrap();

        clock.set(START_MS + 99);
        assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));

        clock.set(START_MS + 100);
        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn clock_set_backwards_revives_unpurged_entry() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v", ttl(100)).unwrap();

        clock.set(START_MS + 100);
        assert_eq!(store.get("k").unwrap(), None);

        clock.set(START_MS + 50);
        assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
    }
}

mod expires_at {
    use super::*;

    #[test]
    fn is_now_plus_ttl() {
        let (mut store, _clock) = new_store();

        let meta = store.set_with("k", "v", ttl(250)).unwrap();

        assert_eq!(meta.expires_at, Some(START_MS + 250));
        assert_eq!(
            store.get("k").unwrap().unwrap().expires_at,
            Some(START_MS + 250)
        );
    }

    #[test]
    fn follows_the_clock_at_write_time() {
        let (mut store, clock) = new_store();
        clock.advance(500);

        let meta = store.set_with("k", "v", ttl(10)).unwrap();

        assert_eq!(meta.expires_at, Some(START_MS + 510));
    }

    #[test]
    fn saturates_at_u64_max_when_now_is_large() {
        let (mut store, clock) = new_store();
        clock.set(u64::MAX - 10);

        let meta = store.set_with("k", "v", ttl(100)).unwrap();

        assert_eq!(meta.expires_at, Some(u64::MAX));
        assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
    }

    #[test]
    fn saturated_entry_expires_at_u64_max() {
        let (mut store, clock) = new_store();
        clock.set(u64::MAX - 10);
        store.set_with("k", "v", ttl(u64::MAX)).unwrap();

        clock.set(u64::MAX - 1);
        assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));

        clock.advance(1);
        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn overwrite_without_ttl_clears_expiration() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v1", ttl(100)).unwrap();

        let meta = store.set("k", "v2").unwrap();
        clock.advance(1_000);

        assert_eq!(meta.expires_at, None);
        assert_eq!(value_of(&store, "k"), Some(b"v2".to_vec()));
    }

    #[test]
    fn overwrite_with_ttl_replaces_expiration() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v1", ttl(100)).unwrap();
        clock.advance(50);

        let meta = store.set_with("k", "v2", ttl(100)).unwrap();

        assert_eq!(meta.expires_at, Some(START_MS + 150));
        assert_eq!(meta.version, 2);
    }
}

mod expired_key_acts_as_absent {
    use super::*;

    fn store_with_expired_key() -> (KvStore<ManualClock>, ManualClock) {
        let (mut store, clock) = new_store();
        store.set_with("k", "v", ttl(10)).unwrap();
        clock.advance(10);

        (store, clock)
    }

    #[test]
    fn get_returns_none() {
        let (store, _clock) = store_with_expired_key();

        assert_eq!(store.get("k"), Ok(None));
    }

    #[test]
    fn scan_skips_it() {
        let (mut store, _clock) = store_with_expired_key();
        store.set("a", "live").unwrap();
        store.set("z", "live").unwrap();

        assert_eq!(keys_of(&store), vec!["a".to_owned(), "z".to_owned()]);
        assert!(store.scan("k", None).is_empty());
    }

    #[test]
    fn scan_limit_counts_only_live_entries() {
        let (mut store, _clock) = store_with_expired_key();
        store.set("a", "live").unwrap();
        store.set("z", "live").unwrap();

        let keys: Vec<String> = store
            .scan("", Some(2))
            .into_iter()
            .map(|entry| entry.key)
            .collect();

        assert_eq!(keys, vec!["a".to_owned(), "z".to_owned()]);
    }

    #[test]
    fn len_and_is_empty_ignore_it() {
        let (mut store, _clock) = store_with_expired_key();

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());

        store.set("other", "v").unwrap();

        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
    }

    #[test]
    fn delete_returns_false() {
        let (mut store, _clock) = store_with_expired_key();

        assert_eq!(store.delete("k"), Ok(false));
    }

    #[test]
    fn delete_if_version_reports_mismatch_without_actual() {
        let (mut store, _clock) = store_with_expired_key();

        let err = store.delete_if_version("k", 1).unwrap_err();

        assert_eq!(
            err,
            KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 1,
                actual: None,
            }
        );
    }

    #[test]
    fn if_absent_write_succeeds() {
        let (mut store, _clock) = store_with_expired_key();

        let meta = store
            .set_with("k", "new", WriteOptions::default().if_absent())
            .unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(value_of(&store, "k"), Some(b"new".to_vec()));
    }

    #[test]
    fn if_present_write_fails_with_key_not_found() {
        let (mut store, _clock) = store_with_expired_key();

        let err = store
            .set_with("k", "new", WriteOptions::default().if_present())
            .unwrap_err();

        assert_eq!(
            err,
            KvError::KeyNotFound {
                key: "k".to_owned()
            }
        );
    }

    #[test]
    fn if_version_write_fails_without_actual() {
        let (mut store, _clock) = store_with_expired_key();

        let err = store
            .set_with("k", "new", WriteOptions::default().if_version(1))
            .unwrap_err();

        assert_eq!(
            err,
            KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 1,
                actual: None,
            }
        );
    }
}

mod recreate_after_expiry {
    use super::*;

    #[test]
    fn version_resets_to_one() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v1", ttl(10)).unwrap();
        store.set_with("k", "v2", ttl(10)).unwrap();
        store.set_with("k", "v3", ttl(10)).unwrap();
        clock.advance(10);

        let meta = store.set("k", "fresh").unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(store.get("k").unwrap().unwrap().version, 1);
    }

    #[test]
    fn version_resets_to_one_after_clock_set() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v1", ttl(10)).unwrap();
        store.set("k", "v2").unwrap();
        store.set_with("k", "v3", ttl(10)).unwrap();
        clock.set(START_MS + 10);

        let meta = store.set("k", "fresh").unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn recreated_entry_uses_new_ttl() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v1", ttl(10)).unwrap();
        clock.advance(10);

        let meta = store.set_with("k", "v2", ttl(10)).unwrap();

        assert_eq!(meta.expires_at, Some(START_MS + 20));
        assert_eq!(value_of(&store, "k"), Some(b"v2".to_vec()));
    }
}

mod purge_outside_transaction {
    use super::*;

    #[test]
    fn removes_expired_entries_and_returns_count() {
        let (mut store, clock) = new_store();
        store.set_with("a", "v", ttl(10)).unwrap();
        store.set_with("b", "v", ttl(20)).unwrap();
        store.set_with("c", "v", ttl(30)).unwrap();
        store.set("d", "v").unwrap();
        clock.advance(20);

        let removed = store.purge_expired();

        assert_eq!(removed, 2);
        assert_eq!(keys_of(&store), vec!["c".to_owned(), "d".to_owned()]);
    }

    #[test]
    fn keeps_live_entries_intact() {
        let (mut store, clock) = new_store();
        store.set_with("a", "v", ttl(10)).unwrap();
        store.set_with("b", "bv", ttl(100)).unwrap();
        clock.advance(10);

        store.purge_expired();

        let entry = store.get("b").unwrap().unwrap();
        assert_eq!(entry.value, b"bv".to_vec());
        assert_eq!(entry.version, 1);
        assert_eq!(entry.expires_at, Some(START_MS + 100));
    }

    #[test]
    fn returns_zero_when_nothing_expired() {
        let (mut store, _clock) = new_store();
        store.set_with("a", "v", ttl(10)).unwrap();
        store.set("b", "v").unwrap();

        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn purged_entry_stays_gone_when_clock_moves_back() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v", ttl(10)).unwrap();
        clock.advance(10);
        store.purge_expired();

        clock.set(START_MS);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn second_purge_removes_nothing() {
        let (mut store, clock) = new_store();
        store.set_with("k", "v", ttl(10)).unwrap();
        clock.advance(10);

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
    }
}

mod purge_inside_transaction {
    use super::*;

    #[test]
    fn removes_only_innermost_expired_entries() {
        let (mut store, clock) = new_store();
        store.set_with("outer", "v", ttl(10)).unwrap();
        store.begin();
        store.set_with("inner1", "v", ttl(10)).unwrap();
        store.set_with("inner2", "v", ttl(10)).unwrap();
        store.set("inner3", "v").unwrap();
        clock.advance(10);

        let removed = store.purge_expired();

        assert_eq!(removed, 2);
        assert_eq!(keys_of(&store), vec!["inner3".to_owned()]);
    }

    #[test]
    fn leaves_outer_expired_entries_in_place() {
        let (mut store, clock) = new_store();
        store.set_with("outer", "v", ttl(10)).unwrap();
        clock.advance(10);
        store.begin();

        assert_eq!(store.purge_expired(), 0);

        store.rollback().unwrap();

        assert_eq!(store.purge_expired(), 1);
    }

    #[test]
    fn leaves_parent_transaction_expired_entries_in_place() {
        let (mut store, clock) = new_store();
        store.begin();
        store.set_with("parent", "v", ttl(10)).unwrap();
        store.begin();
        store.set_with("child", "v", ttl(10)).unwrap();
        clock.advance(10);

        assert_eq!(store.purge_expired(), 1);

        store.commit().unwrap();

        assert_eq!(store.purge_expired(), 1);
    }

    #[test]
    fn does_not_expose_shadowed_outer_value() {
        let (mut store, clock) = new_store();
        store.set("k", "v1").unwrap();
        store.begin();
        store.set_with("k", "v2", ttl(10)).unwrap();
        clock.advance(10);

        assert_eq!(store.purge_expired(), 1);

        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.scan("k", None).is_empty());
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn shadowed_outer_value_stays_hidden_after_commit() {
        let (mut store, clock) = new_store();
        store.set("k", "v1").unwrap();
        store.begin();
        store.set_with("k", "v2", ttl(10)).unwrap();
        clock.advance(10);
        store.purge_expired();

        store.commit().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn shadowed_outer_value_returns_after_rollback() {
        let (mut store, clock) = new_store();
        store.set("k", "v1").unwrap();
        store.begin();
        store.set_with("k", "v2", ttl(10)).unwrap();
        clock.advance(10);
        store.purge_expired();

        store.rollback().unwrap();

        assert_eq!(value_of(&store, "k"), Some(b"v1".to_vec()));
    }

    #[test]
    fn expired_write_shadows_outer_value_before_purge() {
        let (mut store, clock) = new_store();
        store.set("k", "v1").unwrap();
        store.begin();
        store.set_with("k", "v2", ttl(10)).unwrap();

        clock.advance(10);

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
    }
}
