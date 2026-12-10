//! TTL and expiration behaviour under a manually controlled clock.

use p2_kv_store::{Clock, EntryMeta, ManualClock, Store, WriteOptions};

mod expiry_boundary {
    use super::*;

    #[test]
    fn keeps_entry_visible_before_expiry() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store
            .set_with("k", "v", WriteOptions::new().ttl(100))
            .unwrap();

        store.clock().advance(99);

        let entry = store.get("k").unwrap().expect("entry must be live at 1099");
        assert_eq!(entry.value, b"v");
        assert_eq!(entry.expires_at, Some(1_100));
    }

    #[test]
    fn hides_entry_at_exact_expiry_timestamp() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store
            .set_with("k", "v", WriteOptions::new().ttl(100))
            .unwrap();

        store.clock().set(1_100);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn hides_entry_after_expiry() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store
            .set_with("k", "v", WriteOptions::new().ttl(100))
            .unwrap();

        store.clock().advance(5_000);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn expires_zero_ttl_immediately() {
        let mut store = Store::with_clock(ManualClock::new(1_000));

        let meta = store
            .set_with("k", "v", WriteOptions::new().ttl(0))
            .unwrap();

        assert_eq!(meta.expires_at, Some(1_000));
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn never_expires_entry_without_ttl() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        let meta = store.set("k", "v").unwrap();

        store.clock().set(u64::MAX);

        assert_eq!(meta.expires_at, None);
        let entry = store
            .get("k")
            .unwrap()
            .expect("entry without TTL must stay live");
        assert_eq!(entry.expires_at, None);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn clears_expiration_when_overwritten_without_ttl() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store
            .set_with("k", "v1", WriteOptions::new().ttl(100))
            .unwrap();

        let meta = store.set("k", "v2").unwrap();
        store.clock().advance(10_000);

        assert_eq!(
            meta,
            EntryMeta {
                version: 2,
                expires_at: None
            }
        );
        let entry = store
            .get("k")
            .unwrap()
            .expect("overwrite without TTL must not expire");
        assert_eq!(entry.value, b"v2");
    }
}

mod expiration_timestamp {
    use super::*;

    #[test]
    fn sets_expires_at_to_now_plus_ttl() {
        let mut store = Store::with_clock(ManualClock::new(5_000));

        let meta = store
            .set_with("k", "v", WriteOptions::new().ttl(250))
            .unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: Some(5_250)
            }
        );
        assert_eq!(store.get("k").unwrap().unwrap().expires_at, Some(5_250));
    }

    #[test]
    fn measures_ttl_from_write_time_not_store_creation() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.clock().advance(700);

        let meta = store
            .set_with("k", "v", WriteOptions::new().ttl(300))
            .unwrap();

        assert_eq!(meta.expires_at, Some(1_000));
    }

    #[test]
    fn saturates_expires_at_on_overflow() {
        let mut store = Store::with_clock(ManualClock::new(u64::MAX - 10));

        let meta = store
            .set_with("k", "v", WriteOptions::new().ttl(100))
            .unwrap();

        assert_eq!(meta.expires_at, Some(u64::MAX));
        assert!(store.get("k").unwrap().is_some());

        store.clock().set(u64::MAX - 1);

        assert!(store.get("k").unwrap().is_some());

        store.clock().set(u64::MAX);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn saturates_expires_at_for_max_ttl() {
        let mut store = Store::with_clock(ManualClock::new(1_000));

        let meta = store
            .set_with("k", "v", WriteOptions::new().ttl(u64::MAX))
            .unwrap();

        assert_eq!(meta.expires_at, Some(u64::MAX));
        assert_eq!(store.clock().now_ms(), 1_000);
        assert!(store.get("k").unwrap().is_some());
    }
}

mod expired_key_visibility {
    use super::*;

    #[test]
    fn returns_none_from_get() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("k", "v", WriteOptions::new().ttl(10))
            .unwrap();

        store.clock().advance(10);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn excludes_expired_entries_from_scan_prefix() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("user:a", "a", WriteOptions::new().ttl(10))
            .unwrap();
        store.set("user:b", "b").unwrap();
        store
            .set_with("user:c", "c", WriteOptions::new().ttl(50))
            .unwrap();

        store.clock().advance(10);

        let keys: Vec<String> = store
            .scan_prefix("user:", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(keys, vec!["user:b", "user:c"]);

        let all_keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(all_keys, vec!["user:b", "user:c"]);
    }

    #[test]
    fn applies_scan_limit_after_skipping_expired_entries() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("a", "1", WriteOptions::new().ttl(10))
            .unwrap();
        store.set("b", "2").unwrap();
        store.set("c", "3").unwrap();

        store.clock().advance(10);

        let keys: Vec<String> = store
            .scan_prefix("", Some(1))
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(keys, vec!["b"]);
    }

    #[test]
    fn excludes_expired_entries_from_len_and_is_empty() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("a", "1", WriteOptions::new().ttl(10))
            .unwrap();
        store
            .set_with("b", "2", WriteOptions::new().ttl(20))
            .unwrap();

        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        store.clock().set(10);

        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        store.clock().set(20);

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn returns_false_when_deleting_expired_key() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("k", "v", WriteOptions::new().ttl(10))
            .unwrap();

        store.clock().advance(10);

        assert!(!store.delete("k").unwrap());
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn hides_expired_entries_inside_transaction() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("k", "v", WriteOptions::new().ttl(10))
            .unwrap();
        store.begin();
        store
            .set_with("t", "v", WriteOptions::new().ttl(20))
            .unwrap();

        store.clock().set(10);

        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.get("t").unwrap().is_some());
        assert_eq!(store.len(), 1);

        store.clock().set(20);

        assert_eq!(store.get("t").unwrap(), None);
        assert!(store.scan_prefix("", None).is_empty());
        assert!(store.is_empty());
    }
}

mod recreation_after_expiry {
    use super::*;

    #[test]
    fn resets_version_to_one() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("k", "v1", WriteOptions::new().ttl(10))
            .unwrap();
        store
            .set_with("k", "v2", WriteOptions::new().ttl(10))
            .unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().version, 2);

        store.clock().advance(10);
        let meta = store.set("k", "v3").unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: None
            }
        );
        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"v3");
        assert_eq!(entry.version, 1);
    }

    #[test]
    fn increments_version_while_still_live() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("k", "v1", WriteOptions::new().ttl(10))
            .unwrap();

        store.clock().advance(9);
        let meta = store.set("k", "v2").unwrap();

        assert_eq!(meta.version, 2);
    }

    #[test]
    fn resets_version_to_one_inside_transaction() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();
        store.begin();
        store
            .set_with("k", "v3", WriteOptions::new().ttl(10))
            .unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().version, 3);

        store.clock().advance(10);
        let meta = store.set("k", "v4").unwrap();

        assert_eq!(meta.version, 1);
    }
}

mod purge_outside_transaction {
    use super::*;

    #[test]
    fn removes_expired_entries_and_returns_count() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("a", "1", WriteOptions::new().ttl(10))
            .unwrap();
        store
            .set_with("b", "2", WriteOptions::new().ttl(20))
            .unwrap();
        store
            .set_with("c", "3", WriteOptions::new().ttl(30))
            .unwrap();
        store.set("d", "4").unwrap();

        store.clock().set(20);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.len(), 2);

        store.clock().set(0);

        let keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(keys, vec!["c", "d"]);
    }

    #[test]
    fn returns_zero_when_nothing_expired() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("a", "1", WriteOptions::new().ttl(10))
            .unwrap();
        store.set("b", "2").unwrap();

        assert_eq!(store.purge_expired(), 0);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn returns_zero_on_second_purge() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("a", "1", WriteOptions::new().ttl(10))
            .unwrap();
        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn returns_zero_on_empty_store() {
        let mut store = Store::with_clock(ManualClock::new(0));

        assert_eq!(store.purge_expired(), 0);
    }

    #[test]
    fn keeps_live_entries_untouched() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("a", "1", WriteOptions::new().ttl(10))
            .unwrap();
        store.set("b", "2").unwrap();
        store.set("b", "3").unwrap();
        let before = store.get("b").unwrap();

        store.clock().advance(10);
        store.purge_expired();

        assert_eq!(store.get("b").unwrap(), before);
    }
}

mod purge_inside_transaction {
    use super::*;

    #[test]
    fn removes_only_innermost_expired_entries_and_returns_count() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("store", "s", WriteOptions::new().ttl(10))
            .unwrap();
        store.begin();
        store
            .set_with("outer", "o", WriteOptions::new().ttl(10))
            .unwrap();
        store.begin();
        store
            .set_with("inner1", "i", WriteOptions::new().ttl(10))
            .unwrap();
        store
            .set_with("inner2", "i", WriteOptions::new().ttl(10))
            .unwrap();
        store.set("inner3", "i").unwrap();

        store.clock().set(10);

        assert_eq!(store.purge_expired(), 2);
        assert_eq!(store.len(), 1);
        assert_eq!(store.depth(), 2);

        store.clock().set(0);

        let keys: Vec<String> = store
            .scan_prefix("", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();
        assert_eq!(keys, vec!["inner3", "outer", "store"]);
    }

    #[test]
    fn leaves_store_entries_in_place_after_rollback() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("k", "v", WriteOptions::new().ttl(10))
            .unwrap();
        store.begin();

        store.clock().set(10);

        assert_eq!(store.purge_expired(), 0);

        store.rollback().unwrap();
        assert_eq!(store.purge_expired(), 1);
    }

    #[test]
    fn keeps_shadowed_store_entry_hidden_after_purge_and_commit() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "permanent").unwrap();
        store.begin();
        store
            .set_with("k", "short", WriteOptions::new().ttl(10))
            .unwrap();

        store.clock().advance(10);

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.len(), 0);

        store.commit().unwrap();

        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());

        store.clock().set(0);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn keeps_shadowed_outer_transaction_entry_hidden_through_commits() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.begin();
        store.set("k", "permanent").unwrap();
        store.begin();
        store
            .set_with("k", "short", WriteOptions::new().ttl(10))
            .unwrap();

        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("k").unwrap(), None);

        store.commit().unwrap();

        assert_eq!(store.depth(), 1);
        assert_eq!(store.get("k").unwrap(), None);

        store.commit().unwrap();

        assert_eq!(store.depth(), 0);
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn restores_shadowed_entry_when_purging_transaction_rolls_back() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "permanent").unwrap();
        store.begin();
        store
            .set_with("k", "short", WriteOptions::new().ttl(10))
            .unwrap();

        store.clock().advance(10);
        store.purge_expired();
        store.rollback().unwrap();

        let entry = store
            .get("k")
            .unwrap()
            .expect("store entry must reappear after rollback");
        assert_eq!(entry.value, b"permanent");
        assert_eq!(entry.version, 1);
    }

    #[test]
    fn drops_unshadowed_expired_write_so_commit_adds_nothing() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.begin();
        store
            .set_with("k", "short", WriteOptions::new().ttl(10))
            .unwrap();

        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 1);

        store.commit().unwrap();
        store.clock().set(0);

        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn ignores_delete_markers_in_count() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "1").unwrap();
        store.begin();
        store.delete("a").unwrap();
        store
            .set_with("b", "2", WriteOptions::new().ttl(10))
            .unwrap();

        store.clock().advance(10);

        assert_eq!(store.purge_expired(), 1);
        assert_eq!(store.get("a").unwrap(), None);
    }
}
