use p2_kv_store::{ManualClock, Store, WriteOptions};

mod prefix_matching {
    use super::*;

    #[test]
    fn returns_all_live_keys_for_empty_prefix() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("b", "2").unwrap();
        store.set("a", "1").unwrap();
        store.set("c/d", "3").unwrap();

        let entries = store.scan_prefix("", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["a", "b", "c/d"]);
    }

    #[test]
    fn returns_empty_for_empty_store() {
        let store = Store::with_clock(ManualClock::new(0));

        assert!(store.scan_prefix("", None).is_empty());
        assert!(store.scan_prefix("user:", None).is_empty());
    }

    #[test]
    fn returns_only_keys_matching_prefix() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("user:1", "alice").unwrap();
        store.set("user:2", "bob").unwrap();
        store.set("users", "list").unwrap();
        store.set("use", "verb").unwrap();
        store.set("order:1", "book").unwrap();
        store.set("auser:1", "other").unwrap();

        let entries = store.scan_prefix("user:", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["user:1", "user:2"]);
    }

    #[test]
    fn includes_key_equal_to_prefix() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("user", "root").unwrap();
        store.set("user:1", "alice").unwrap();
        store.set("usa", "country").unwrap();

        let entries = store.scan_prefix("user", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["user", "user:1"]);
    }

    #[test]
    fn returns_empty_when_no_key_matches() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("user:1", "alice").unwrap();

        assert!(store.scan_prefix("order:", None).is_empty());
    }

    #[test]
    fn returns_full_entries() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();
        store
            .set_with("t", "temp", WriteOptions::new().ttl(500))
            .unwrap();

        let entries = store.scan_prefix("", None);

        assert_eq!(entries.len(), 2);
        assert_eq!(entries[0].key, "k");
        assert_eq!(entries[0].value, b"v2".to_vec());
        assert_eq!(entries[0].version, 2);
        assert_eq!(entries[0].expires_at, None);
        assert_eq!(entries[1].key, "t");
        assert_eq!(entries[1].value, b"temp".to_vec());
        assert_eq!(entries[1].version, 1);
        assert_eq!(entries[1].expires_at, Some(1_500));
    }
}

mod ordering {
    use super::*;

    #[test]
    fn sorts_keys_lexicographically_regardless_of_insertion_order() {
        let mut store = Store::with_clock(ManualClock::new(0));
        for key in ["k10", "k2", "k1", "kb", "kA", "k", "ka", "k02"] {
            store.set(key, key).unwrap();
        }

        let entries = store.scan_prefix("k", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["k", "k02", "k1", "k10", "k2", "kA", "ka", "kb"]);
    }

    #[test]
    fn sorts_transactional_writes_among_committed_keys() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("d", "1").unwrap();
        store.set("a", "1").unwrap();

        store.begin();
        store.set("e", "2").unwrap();
        store.set("b", "2").unwrap();
        store.begin();
        store.set("c", "3").unwrap();

        let entries = store.scan_prefix("", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["a", "b", "c", "d", "e"]);
    }
}

mod limits {
    use super::*;

    #[test]
    fn returns_empty_for_zero_limit() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "1").unwrap();
        store.set("b", "2").unwrap();

        assert!(store.scan_prefix("", Some(0)).is_empty());
    }

    #[test]
    fn returns_first_sorted_entries_for_finite_limit() {
        let mut store = Store::with_clock(ManualClock::new(0));
        for key in ["e", "c", "a", "d", "b"] {
            store.set(key, key).unwrap();
        }

        let entries = store.scan_prefix("", Some(3));

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["a", "b", "c"]);
    }

    #[test]
    fn applies_limit_after_prefix_filter() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "x").unwrap();
        store.set("p:3", "x").unwrap();
        store.set("p:1", "x").unwrap();
        store.set("p:2", "x").unwrap();
        store.set("z", "x").unwrap();

        let entries = store.scan_prefix("p:", Some(2));

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["p:1", "p:2"]);
    }

    #[test]
    fn returns_all_entries_when_limit_exceeds_count() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("b", "2").unwrap();
        store.set("a", "1").unwrap();

        let entries = store.scan_prefix("", Some(10));

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["a", "b"]);
    }

    #[test]
    fn returns_all_entries_when_limit_equals_count() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("b", "2").unwrap();
        store.set("a", "1").unwrap();

        assert_eq!(store.scan_prefix("", Some(2)).len(), 2);
    }

    #[test]
    fn skips_expired_and_deleted_keys_before_applying_limit() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("a", "1", WriteOptions::new().ttl(10))
            .unwrap();
        store.set("b", "2").unwrap();
        store.set("c", "3").unwrap();
        store.set("d", "4").unwrap();
        store.set("e", "5").unwrap();

        store.clock().advance(10);
        store.begin();
        store.delete("b").unwrap();

        let entries = store.scan_prefix("", Some(2));

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["c", "d"]);
    }
}

mod expiration {
    use super::*;

    #[test]
    fn excludes_expired_keys() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store
            .set_with("k:short", "s", WriteOptions::new().ttl(100))
            .unwrap();
        store
            .set_with("k:long", "l", WriteOptions::new().ttl(1_000))
            .unwrap();
        store.set("k:forever", "f").unwrap();

        store.clock().advance(99);
        let before = store.scan_prefix("k:", None);

        store.clock().advance(1);
        let at_boundary = store.scan_prefix("k:", None);

        let before_keys: Vec<&str> = before.iter().map(|entry| entry.key.as_str()).collect();
        let boundary_keys: Vec<&str> = at_boundary.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(before_keys, vec!["k:forever", "k:long", "k:short"]);
        assert_eq!(boundary_keys, vec!["k:forever", "k:long"]);
    }

    #[test]
    fn excludes_zero_ttl_keys() {
        let mut store = Store::with_clock(ManualClock::new(500));
        store
            .set_with("gone", "x", WriteOptions::new().ttl(0))
            .unwrap();
        store.set("kept", "y").unwrap();

        let entries = store.scan_prefix("", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["kept"]);
    }

    #[test]
    fn excludes_keys_expired_inside_transaction() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "1").unwrap();

        store.begin();
        store
            .set_with("b", "2", WriteOptions::new().ttl(50))
            .unwrap();
        store.clock().advance(50);

        let entries = store.scan_prefix("", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["a"]);
    }

    #[test]
    fn excludes_committed_key_when_transaction_overwrite_expires() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "durable").unwrap();

        store.begin();
        store
            .set_with("k", "temporary", WriteOptions::new().ttl(5))
            .unwrap();
        store.clock().advance(5);

        assert!(store.scan_prefix("", None).is_empty());
    }
}

mod transactions {
    use super::*;

    #[test]
    fn excludes_keys_deleted_in_transaction() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "1").unwrap();
        store.set("b", "2").unwrap();
        store.set("c", "3").unwrap();

        store.begin();
        store.delete("b").unwrap();

        let entries = store.scan_prefix("", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["a", "c"]);
    }

    #[test]
    fn excludes_keys_deleted_by_version_in_transaction() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "1").unwrap();
        store.set("b", "2").unwrap();

        store.begin();
        store.delete_if_version("a", 1).unwrap();

        let entries = store.scan_prefix("", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["b"]);
    }

    #[test]
    fn includes_uncommitted_writes() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "1").unwrap();

        store.begin();
        store.set("b", "2").unwrap();

        let entries = store.scan_prefix("", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["a", "b"]);
        assert_eq!(entries[1].value, b"2".to_vec());
        assert_eq!(entries[1].version, 1);
    }

    #[test]
    fn shows_overwritten_key_once_with_new_value() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "old").unwrap();
        store.set("b", "keep").unwrap();

        store.begin();
        store.set("a", "new").unwrap();

        let entries = store.scan_prefix("", None);

        assert_eq!(entries.len(), 2);
        assert_eq!(entries[0].key, "a");
        assert_eq!(entries[0].value, b"new".to_vec());
        assert_eq!(entries[0].version, 2);
        assert_eq!(entries[1].key, "b");
        assert_eq!(entries[1].value, b"keep".to_vec());
    }

    #[test]
    fn shows_key_rewritten_across_layers_once() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "store").unwrap();

        store.begin();
        store.set("k", "outer").unwrap();
        store.begin();
        store.set("k", "inner").unwrap();

        let entries = store.scan_prefix("", None);

        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0].value, b"inner".to_vec());
        assert_eq!(entries[0].version, 3);
    }

    #[test]
    fn combines_writes_and_deletes_across_nested_transactions() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "store-a").unwrap();
        store.set("b", "store-b").unwrap();
        store.set("c", "store-c").unwrap();

        store.begin();
        store.delete("a").unwrap();
        store.set("b", "outer-b").unwrap();
        store.set("d", "outer-d").unwrap();
        store.begin();
        store.set("a", "inner-a").unwrap();
        store.delete("c").unwrap();
        store.set("d", "inner-d").unwrap();
        store.begin();
        store.delete("b").unwrap();
        store.set("e", "deepest-e").unwrap();

        let entries = store.scan_prefix("", None);

        let view: Vec<(&str, &[u8], u64)> = entries
            .iter()
            .map(|entry| (entry.key.as_str(), entry.value.as_slice(), entry.version))
            .collect();
        assert_eq!(
            view,
            vec![
                ("a", b"inner-a".as_slice(), 1),
                ("d", b"inner-d".as_slice(), 2),
                ("e", b"deepest-e".as_slice(), 1),
            ]
        );
    }

    #[test]
    fn restores_outer_view_after_inner_rollback() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "store-a").unwrap();

        store.begin();
        store.set("b", "outer-b").unwrap();
        store.begin();
        store.delete("a").unwrap();
        store.set("b", "inner-b").unwrap();
        store.set("c", "inner-c").unwrap();
        store.rollback().unwrap();

        let entries = store.scan_prefix("", None);

        let view: Vec<(&str, &[u8])> = entries
            .iter()
            .map(|entry| (entry.key.as_str(), entry.value.as_slice()))
            .collect();
        assert_eq!(
            view,
            vec![("a", b"store-a".as_slice()), ("b", b"outer-b".as_slice())]
        );
    }

    #[test]
    fn reflects_inner_commit_in_outer_view() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "store-a").unwrap();
        store.set("b", "store-b").unwrap();

        store.begin();
        store.begin();
        store.delete("a").unwrap();
        store.set("c", "inner-c").unwrap();
        store.commit().unwrap();

        let entries = store.scan_prefix("", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(store.depth(), 1);
        assert_eq!(keys, vec!["b", "c"]);
    }

    #[test]
    fn filters_transactional_view_by_prefix() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("p:1", "store").unwrap();
        store.set("q:1", "store").unwrap();

        store.begin();
        store.set("p:0", "tx").unwrap();
        store.set("q:0", "tx").unwrap();
        store.delete("p:1").unwrap();
        store.set("p:2", "tx").unwrap();

        let entries = store.scan_prefix("p:", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["p:0", "p:2"]);
    }

    #[test]
    fn restores_store_view_after_full_rollback() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("a", "1").unwrap();

        store.begin();
        store.set("b", "2").unwrap();
        store.delete("a").unwrap();
        store.rollback().unwrap();

        let entries = store.scan_prefix("", None);

        let keys: Vec<&str> = entries.iter().map(|entry| entry.key.as_str()).collect();
        assert_eq!(keys, vec!["a"]);
    }
}
