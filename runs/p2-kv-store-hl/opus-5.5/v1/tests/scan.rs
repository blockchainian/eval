use p2_kv_store::{Entry, KvStore, ManualClock, WriteOptions};

fn new_store() -> (KvStore<ManualClock>, ManualClock) {
    let clock = ManualClock::new(1_000);

    (KvStore::with_clock(clock.clone()), clock)
}

fn store_with(keys: &[&str]) -> KvStore<ManualClock> {
    let (mut store, _) = new_store();
    for key in keys {
        store.set(key, key.as_bytes()).unwrap();
    }

    store
}

fn keys_of(entries: &[Entry]) -> Vec<&str> {
    entries.iter().map(|entry| entry.key.as_str()).collect()
}

fn scan_keys(store: &KvStore<ManualClock>, prefix: &str, limit: Option<usize>) -> Vec<String> {
    store
        .scan(prefix, limit)
        .into_iter()
        .map(|entry| entry.key)
        .collect()
}

mod prefix {
    use super::*;

    #[test]
    fn empty_prefix_returns_all_live_keys() {
        let store = store_with(&["b", "a", "c/1"]);

        assert_eq!(scan_keys(&store, "", None), ["a", "b", "c/1"]);
    }

    #[test]
    fn empty_store_returns_nothing() {
        let (store, _) = new_store();

        assert!(store.scan("", None).is_empty());
    }

    #[test]
    fn specific_prefix_returns_only_matching_keys() {
        let store = store_with(&["user:1", "user:2", "order:1", "users", "use"]);

        assert_eq!(scan_keys(&store, "user:", None), ["user:1", "user:2"]);
    }

    #[test]
    fn prefix_equal_to_full_key_includes_that_key() {
        let store = store_with(&["abc", "abcd", "abd"]);

        assert_eq!(scan_keys(&store, "abc", None), ["abc", "abcd"]);
    }

    #[test]
    fn prefix_without_match_returns_nothing() {
        let store = store_with(&["a", "b", "c"]);

        assert!(store.scan("d", None).is_empty());
        assert!(store.scan("aa", None).is_empty());
    }

    #[test]
    fn adjacent_keys_are_split_at_prefix_boundary() {
        let store = store_with(&["a", "ab", "b"]);

        assert_eq!(scan_keys(&store, "a", None), ["a", "ab"]);
        assert_eq!(scan_keys(&store, "ab", None), ["ab"]);
        assert_eq!(scan_keys(&store, "b", None), ["b"]);
    }

    #[test]
    fn prefix_longer_than_every_key_returns_nothing() {
        let store = store_with(&["a", "ab"]);

        assert!(store.scan("abc", None).is_empty());
    }

    #[test]
    fn returned_entries_carry_value_and_version() {
        let (mut store, _) = new_store();
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();

        let entries = store.scan("k", None);

        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0].value, b"v2");
        assert_eq!(entries[0].version, 2);
        assert_eq!(entries[0].expires_at, None);
    }
}

mod ordering {
    use super::*;

    #[test]
    fn results_are_sorted_lexicographically_regardless_of_insert_order() {
        let store = store_with(&["m", "b", "z", "a", "ab", "aa", "B", "a0"]);

        assert_eq!(
            scan_keys(&store, "", None),
            ["B", "a", "a0", "aa", "ab", "b", "m", "z"]
        );
    }

    #[test]
    fn prefix_results_are_sorted() {
        let store = store_with(&["p:3", "p:10", "p:1", "p:2", "q:0"]);

        assert_eq!(scan_keys(&store, "p:", None), ["p:1", "p:10", "p:2", "p:3"]);
    }
}

mod limit {
    use super::*;

    #[test]
    fn zero_limit_returns_nothing() {
        let store = store_with(&["a", "b", "c"]);

        assert!(store.scan("", Some(0)).is_empty());
    }

    #[test]
    fn finite_limit_returns_first_entries_in_order() {
        let store = store_with(&["d", "b", "a", "c"]);

        assert_eq!(scan_keys(&store, "", Some(2)), ["a", "b"]);
    }

    #[test]
    fn limit_applies_after_prefix_filter() {
        let store = store_with(&["a", "x:1", "x:2", "x:3", "z"]);

        assert_eq!(scan_keys(&store, "x:", Some(2)), ["x:1", "x:2"]);
    }

    #[test]
    fn limit_equal_to_total_returns_all() {
        let store = store_with(&["a", "b", "c"]);

        assert_eq!(scan_keys(&store, "", Some(3)), ["a", "b", "c"]);
    }

    #[test]
    fn limit_above_total_returns_all() {
        let store = store_with(&["a", "b", "c"]);

        assert_eq!(scan_keys(&store, "", Some(10)), ["a", "b", "c"]);
        assert_eq!(scan_keys(&store, "", Some(usize::MAX)), ["a", "b", "c"]);
    }

    #[test]
    fn no_limit_returns_all() {
        let keys: Vec<String> = (0..50).map(|index| format!("k{index:02}")).collect();
        let (mut store, _) = new_store();
        for key in &keys {
            store.set(key, "v").unwrap();
        }

        assert_eq!(scan_keys(&store, "", None), keys);
    }

    #[test]
    fn limit_skips_expired_entries_instead_of_counting_them() {
        let (mut store, clock) = new_store();
        store
            .set_with("a", "v", WriteOptions::default().ttl(10))
            .unwrap();
        store
            .set_with("b", "v", WriteOptions::default().ttl(10))
            .unwrap();
        store.set("c", "v").unwrap();
        store.set("d", "v").unwrap();

        clock.advance(10);

        assert_eq!(scan_keys(&store, "", Some(2)), ["c", "d"]);
    }
}

mod expiration {
    use super::*;

    #[test]
    fn excludes_expired_keys() {
        let (mut store, clock) = new_store();
        store.set("keep", "v").unwrap();
        store
            .set_with("short", "v", WriteOptions::default().ttl(5))
            .unwrap();
        store
            .set_with("long", "v", WriteOptions::default().ttl(50))
            .unwrap();

        assert_eq!(scan_keys(&store, "", None), ["keep", "long", "short"]);

        clock.advance(5);
        assert_eq!(scan_keys(&store, "", None), ["keep", "long"]);

        clock.advance(45);
        assert_eq!(scan_keys(&store, "", None), ["keep"]);
    }

    #[test]
    fn zero_ttl_entry_never_appears() {
        let (mut store, _) = new_store();
        store
            .set_with("gone", "v", WriteOptions::default().ttl(0))
            .unwrap();

        assert!(store.scan("", None).is_empty());
    }

    #[test]
    fn excludes_keys_expired_inside_transaction() {
        let (mut store, clock) = new_store();
        store.set("base", "v").unwrap();
        store.begin();
        store
            .set_with("tx", "v", WriteOptions::default().ttl(5))
            .unwrap();

        clock.advance(5);

        assert_eq!(scan_keys(&store, "", None), ["base"]);
    }

    #[test]
    fn expired_transaction_write_does_not_reveal_shadowed_base_value() {
        let (mut store, clock) = new_store();
        store.set("k", "base").unwrap();
        store.begin();
        store
            .set_with("k", "tx", WriteOptions::default().ttl(5))
            .unwrap();

        clock.advance(5);

        assert!(store.scan("", None).is_empty());
    }
}

mod transactions {
    use super::*;

    #[test]
    fn excludes_keys_deleted_in_transaction() {
        let mut store = store_with(&["a", "b", "c"]);
        store.begin();
        assert!(store.delete("b").unwrap());

        assert_eq!(scan_keys(&store, "", None), ["a", "c"]);
    }

    #[test]
    fn excludes_keys_deleted_by_version_in_transaction() {
        let mut store = store_with(&["a", "b"]);
        store.begin();
        assert!(store.delete_if_version("a", 1).unwrap());

        assert_eq!(scan_keys(&store, "", None), ["b"]);
    }

    #[test]
    fn includes_uncommitted_new_keys_in_order() {
        let mut store = store_with(&["b", "d"]);
        store.begin();
        store.set("c", "c").unwrap();
        store.set("a", "a").unwrap();

        assert_eq!(scan_keys(&store, "", None), ["a", "b", "c", "d"]);
    }

    #[test]
    fn overwrite_appears_once_with_transaction_value() {
        let (mut store, _) = new_store();
        store.set("a", "base-a").unwrap();
        store.set("b", "base-b").unwrap();
        store.begin();
        store.set("a", "tx-a").unwrap();

        let entries = store.scan("", None);

        assert_eq!(keys_of(&entries), ["a", "b"]);
        assert_eq!(entries[0].value, b"tx-a");
        assert_eq!(entries[0].version, 2);
        assert_eq!(entries[1].value, b"base-b");
    }

    #[test]
    fn delete_then_rewrite_in_transaction_appears_once() {
        let (mut store, _) = new_store();
        store.set("a", "base").unwrap();
        store.begin();
        store.delete("a").unwrap();
        store.set("a", "again").unwrap();

        let entries = store.scan("", None);

        assert_eq!(keys_of(&entries), ["a"]);
        assert_eq!(entries[0].value, b"again");
        assert_eq!(entries[0].version, 1);
    }

    #[test]
    fn nested_overwrites_appear_once_with_innermost_value() {
        let (mut store, _) = new_store();
        store.set("k", "base").unwrap();
        store.set("other", "base").unwrap();
        store.begin();
        store.set("k", "outer").unwrap();
        store.begin();
        store.set("k", "middle").unwrap();
        store.begin();
        store.set("k", "inner").unwrap();

        let entries = store.scan("", None);

        assert_eq!(keys_of(&entries), ["k", "other"]);
        assert_eq!(entries[0].value, b"inner");
        assert_eq!(entries[0].version, 4);
    }

    #[test]
    fn inner_delete_hides_key_written_by_outer_transaction() {
        let mut store = store_with(&["a"]);
        store.begin();
        store.set("b", "outer").unwrap();
        store.begin();
        store.delete("b").unwrap();
        store.delete("a").unwrap();

        assert!(store.scan("", None).is_empty());
    }

    #[test]
    fn rollback_restores_previous_scan() {
        let mut store = store_with(&["a", "b"]);
        store.begin();
        store.set("c", "c").unwrap();
        store.delete("a").unwrap();
        store.set("b", "tx").unwrap();
        store.rollback().unwrap();

        let entries = store.scan("", None);

        assert_eq!(keys_of(&entries), ["a", "b"]);
        assert_eq!(entries[1].value, b"b");
        assert_eq!(entries[1].version, 1);
    }

    #[test]
    fn prefix_filters_merged_view() {
        let mut store = store_with(&["x:1", "x:3", "y:1"]);
        store.begin();
        store.set("x:2", "v").unwrap();
        store.set("y:2", "v").unwrap();
        store.delete("x:3").unwrap();

        assert_eq!(scan_keys(&store, "x:", None), ["x:1", "x:2"]);
        assert_eq!(scan_keys(&store, "y:", None), ["y:1", "y:2"]);
    }

    #[test]
    fn limit_applies_to_merged_view() {
        let mut store = store_with(&["b", "d", "f"]);
        store.begin();
        store.set("a", "v").unwrap();
        store.delete("b").unwrap();
        store.begin();
        store.set("c", "v").unwrap();
        store.set("d", "inner").unwrap();

        let entries = store.scan("", Some(3));

        assert_eq!(keys_of(&entries), ["a", "c", "d"]);
        assert_eq!(entries[2].value, b"inner");
        assert!(store.scan("", Some(0)).is_empty());
        assert_eq!(scan_keys(&store, "", Some(10)), ["a", "c", "d", "f"]);
    }
}
