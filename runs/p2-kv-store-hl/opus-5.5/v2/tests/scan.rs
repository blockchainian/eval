use p2_kv_store::{Entry, KvStore, ManualClock, WriteOptions};

fn new_store() -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(1_000))
}

fn keys_of(entries: &[Entry]) -> Vec<&str> {
    entries.iter().map(|entry| entry.key.as_str()).collect()
}

fn fill(store: &mut KvStore<ManualClock>, keys: &[&str]) {
    for key in keys {
        store.set(key, key.as_bytes()).unwrap();
    }
}

mod prefix {
    use super::*;

    #[test]
    fn empty_prefix_returns_all_live_keys() {
        let mut store = new_store();
        fill(&mut store, &["b", "a", "user:1", "order:7"]);

        let entries = store.scan_prefix("", None);

        assert_eq!(keys_of(&entries), vec!["a", "b", "order:7", "user:1"]);
    }

    #[test]
    fn empty_store_returns_nothing() {
        let store = new_store();

        assert!(store.scan_prefix("", None).is_empty());
    }

    #[test]
    fn specific_prefix_returns_only_matching_keys() {
        let mut store = new_store();
        fill(&mut store, &["user:1", "user:2", "users", "use", "order:1"]);

        let entries = store.scan_prefix("user:", None);

        assert_eq!(keys_of(&entries), vec!["user:1", "user:2"]);
    }

    #[test]
    fn prefix_equal_to_a_key_includes_that_key() {
        let mut store = new_store();
        fill(&mut store, &["app", "apple", "apply", "ap"]);

        let entries = store.scan_prefix("app", None);

        assert_eq!(keys_of(&entries), vec!["app", "apple", "apply"]);
    }

    #[test]
    fn prefix_with_no_match_returns_nothing() {
        let mut store = new_store();
        fill(&mut store, &["a", "b"]);

        assert!(store.scan_prefix("z", None).is_empty());
    }

    #[test]
    fn entries_carry_value_version_and_expiry() {
        let mut store = new_store();
        store.set("k", b"one".to_vec()).unwrap();
        store
            .set_with("k", b"two".to_vec(), WriteOptions::default().ttl_ms(50))
            .unwrap();

        let entries = store.scan_prefix("k", None);

        assert_eq!(
            entries,
            vec![Entry {
                key: "k".to_owned(),
                value: b"two".to_vec(),
                version: 2,
                expires_at: Some(1_050),
            }]
        );
    }
}

mod ordering {
    use super::*;

    #[test]
    fn keys_are_sorted_lexicographically_by_bytes() {
        let mut store = new_store();
        fill(&mut store, &["b", "B", "a10", "a2", "a", "a1", "ä"]);

        let entries = store.scan_prefix("", None);

        assert_eq!(keys_of(&entries), vec!["B", "a", "a1", "a10", "a2", "b", "ä"]);
    }

    #[test]
    fn order_ignores_insertion_order() {
        let mut store = new_store();
        fill(&mut store, &["k:3", "k:1", "k:2"]);

        let entries = store.scan_prefix("k:", None);

        assert_eq!(keys_of(&entries), vec!["k:1", "k:2", "k:3"]);
    }
}

mod limit {
    use super::*;

    #[test]
    fn zero_limit_returns_nothing() {
        let mut store = new_store();
        fill(&mut store, &["a", "b", "c"]);

        assert!(store.scan_prefix("", Some(0)).is_empty());
    }

    #[test]
    fn finite_limit_returns_first_keys_in_order() {
        let mut store = new_store();
        fill(&mut store, &["d", "c", "b", "a"]);

        let entries = store.scan_prefix("", Some(2));

        assert_eq!(keys_of(&entries), vec!["a", "b"]);
    }

    #[test]
    fn limit_larger_than_matches_returns_all_matches() {
        let mut store = new_store();
        fill(&mut store, &["a", "b", "c"]);

        let entries = store.scan_prefix("", Some(10));

        assert_eq!(keys_of(&entries), vec!["a", "b", "c"]);
    }

    #[test]
    fn limit_applies_after_prefix_filter() {
        let mut store = new_store();
        fill(&mut store, &["a", "k:1", "k:2", "k:3", "z"]);

        let entries = store.scan_prefix("k:", Some(2));

        assert_eq!(keys_of(&entries), vec!["k:1", "k:2"]);
    }

    #[test]
    fn limit_skips_expired_keys_instead_of_counting_them() {
        let mut store = new_store();
        store
            .set_with("a", b"x".to_vec(), WriteOptions::default().ttl_ms(10))
            .unwrap();
        fill(&mut store, &["b", "c", "d"]);
        store.clock().advance(10);

        let entries = store.scan_prefix("", Some(2));

        assert_eq!(keys_of(&entries), vec!["b", "c"]);
    }
}

mod expiration {
    use super::*;

    #[test]
    fn excludes_keys_at_their_expiry_timestamp() {
        let mut store = new_store();
        store
            .set_with("a", b"x".to_vec(), WriteOptions::default().ttl_ms(100))
            .unwrap();
        fill(&mut store, &["b"]);

        store.clock().advance(99);
        assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["a", "b"]);

        store.clock().advance(1);
        assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["b"]);
    }

    #[test]
    fn excludes_keys_written_with_zero_ttl() {
        let mut store = new_store();
        store
            .set_with("a", b"x".to_vec(), WriteOptions::default().ttl_ms(0))
            .unwrap();

        assert!(store.scan_prefix("", None).is_empty());
    }

    #[test]
    fn excludes_keys_expired_by_a_clock_kept_outside_the_store() {
        let clock = ManualClock::new(0);
        let mut store = KvStore::with_clock(clock.clone());
        store
            .set_with("a", b"x".to_vec(), WriteOptions::default().ttl_ms(5))
            .unwrap();

        clock.set(5);

        assert!(store.scan_prefix("a", None).is_empty());
    }

    #[test]
    fn excludes_expired_writes_made_inside_a_transaction() {
        let mut store = new_store();
        fill(&mut store, &["a"]);
        store.begin();
        store
            .set_with("b", b"x".to_vec(), WriteOptions::default().ttl_ms(10))
            .unwrap();

        store.clock().advance(10);

        assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["a"]);
    }

    #[test]
    fn expired_transactional_overwrite_hides_the_outer_value() {
        let mut store = new_store();
        fill(&mut store, &["a"]);
        store.begin();
        store
            .set_with("a", b"short".to_vec(), WriteOptions::default().ttl_ms(10))
            .unwrap();

        store.clock().advance(10);

        assert!(store.scan_prefix("", None).is_empty());
    }
}

mod transactions {
    use super::*;

    #[test]
    fn excludes_keys_deleted_in_a_transaction() {
        let mut store = new_store();
        fill(&mut store, &["a", "b", "c"]);
        store.begin();

        assert!(store.delete("b").unwrap());

        assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["a", "c"]);
    }

    #[test]
    fn excludes_keys_deleted_in_an_outer_transaction_from_inner_scans() {
        let mut store = new_store();
        fill(&mut store, &["a", "b"]);
        store.begin();
        store.delete("a").unwrap();
        store.begin();

        assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["b"]);
    }

    #[test]
    fn deleted_key_returns_after_rollback() {
        let mut store = new_store();
        fill(&mut store, &["a", "b"]);
        store.begin();
        store.delete("a").unwrap();

        store.rollback().unwrap();

        assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["a", "b"]);
    }

    #[test]
    fn includes_uncommitted_writes_in_order() {
        let mut store = new_store();
        fill(&mut store, &["a", "c"]);
        store.begin();

        store.set("b", b"new".to_vec()).unwrap();
        store.set("d", b"new".to_vec()).unwrap();

        assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["a", "b", "c", "d"]);
    }

    #[test]
    fn transactional_overwrite_appears_once_with_new_value() {
        let mut store = new_store();
        store.set("k", b"old".to_vec()).unwrap();
        store.begin();

        store.set("k", b"new".to_vec()).unwrap();

        let entries = store.scan_prefix("", None);
        assert_eq!(keys_of(&entries), vec!["k"]);
        assert_eq!(entries[0].value, b"new".to_vec());
        assert_eq!(entries[0].version, 2);
    }

    #[test]
    fn overwrite_at_every_nesting_level_appears_once() {
        let mut store = new_store();
        fill(&mut store, &["a", "k", "z"]);
        store.begin();
        store.set("k", b"outer".to_vec()).unwrap();
        store.begin();
        store.set("k", b"inner".to_vec()).unwrap();

        let entries = store.scan_prefix("", None);

        assert_eq!(keys_of(&entries), vec!["a", "k", "z"]);
        assert_eq!(entries[1].value, b"inner".to_vec());
        assert_eq!(entries[1].version, 3);
    }

    #[test]
    fn delete_then_rewrite_in_a_transaction_appears_once() {
        let mut store = new_store();
        fill(&mut store, &["k"]);
        store.begin();
        store.delete("k").unwrap();
        store.begin();

        store.set("k", b"again".to_vec()).unwrap();

        let entries = store.scan_prefix("", None);
        assert_eq!(keys_of(&entries), vec!["k"]);
        assert_eq!(entries[0].value, b"again".to_vec());
        assert_eq!(entries[0].version, 1);
    }

    #[test]
    fn limit_counts_merged_view_without_duplicates() {
        let mut store = new_store();
        fill(&mut store, &["a", "b", "c"]);
        store.begin();
        store.set("a", b"new".to_vec()).unwrap();
        store.set("b", b"new".to_vec()).unwrap();

        let entries = store.scan_prefix("", Some(3));

        assert_eq!(keys_of(&entries), vec!["a", "b", "c"]);
    }

    #[test]
    fn prefix_filter_applies_to_uncommitted_writes() {
        let mut store = new_store();
        fill(&mut store, &["user:1"]);
        store.begin();

        store.set("user:2", b"x".to_vec()).unwrap();
        store.set("order:1", b"x".to_vec()).unwrap();

        assert_eq!(
            keys_of(&store.scan_prefix("user:", None)),
            vec!["user:1", "user:2"]
        );
    }

    #[test]
    fn scan_matches_store_after_full_commit() {
        let mut store = new_store();
        fill(&mut store, &["a", "b"]);
        store.begin();
        store.delete("a").unwrap();
        store.set("c", b"x".to_vec()).unwrap();

        store.commit().unwrap();

        assert_eq!(keys_of(&store.scan_prefix("", None)), vec!["b", "c"]);
    }
}
