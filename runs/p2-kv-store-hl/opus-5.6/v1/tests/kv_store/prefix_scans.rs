use p2_kv_store::{KvStore, ManualClock, PutOptions};

use crate::{collect_keys, create_store};

fn create_store_with_keys(keys: &[&str]) -> KvStore<ManualClock> {
    let mut store = create_store();
    for key in keys {
        store.put(key, "committed").unwrap();
    }
    store
}

mod prefix {
    use super::*;

    #[test]
    fn empty_returns_every_entry_in_key_order() {
        let store = create_store_with_keys(&["b", "a:2", "é", "a:10", "B"]);

        let entries = store.scan_prefix("", None);

        assert_eq!(collect_keys(&entries), ["B", "a:10", "a:2", "b", "é"]);
    }

    #[test]
    fn selects_only_matching_keys() {
        let store = create_store_with_keys(&["use", "user", "user:2", "user:1", "uses", "z"]);

        let entries = store.scan_prefix("user", None);

        assert_eq!(collect_keys(&entries), ["user", "user:1", "user:2"]);
    }

    #[test]
    fn without_matches_returns_nothing() {
        let store = create_store_with_keys(&["a", "c"]);

        assert!(store.scan_prefix("b", None).is_empty());
    }
}

mod limit {
    use super::*;

    #[test]
    fn caps_the_number_of_entries() {
        let store = create_store_with_keys(&["a", "b", "c"]);
        let cases: [(usize, &[&str]); 4] = [
            (0, &[]),
            (2, &["a", "b"]),
            (3, &["a", "b", "c"]),
            (10, &["a", "b", "c"]),
        ];

        for (limit, expected_keys) in cases {
            let entries = store.scan_prefix("", Some(limit));
            assert_eq!(collect_keys(&entries), expected_keys);
        }
    }

    #[test]
    fn does_not_count_hidden_entries() {
        let mut store = create_store_with_keys(&["b", "c", "d"]);
        store
            .put_with_options("a", "expired", PutOptions::new().ttl_ms(0))
            .unwrap();
        store.begin_transaction();
        store.delete("b").unwrap();

        let entries = store.scan_prefix("", Some(2));

        assert_eq!(collect_keys(&entries), ["c", "d"]);
    }
}

mod inside_transactions {
    use super::*;

    #[test]
    fn merges_uncommitted_changes_without_duplicates() {
        let mut store = create_store_with_keys(&["k:1", "k:3", "k:5"]);
        store.begin_transaction();
        store.put("k:2", "outer").unwrap();
        store.put("k:3", "outer").unwrap();
        store.begin_transaction();
        store.put("k:3", "inner").unwrap();
        store.put("k:4", "inner").unwrap();
        store.delete("k:5").unwrap();

        let entries = store.scan_prefix("k:", None);

        assert_eq!(collect_keys(&entries), ["k:1", "k:2", "k:3", "k:4"]);
        assert_eq!(entries[2].value, b"inner");
        assert_eq!(entries[2].version, 3);
        assert_eq!(store.len(), 4);
    }

    #[test]
    fn expired_uncommitted_write_hides_the_committed_entry() {
        let mut store = create_store_with_keys(&["a", "b"]);
        store.begin_transaction();
        store
            .put_with_options("a", "temporary", PutOptions::new().ttl_ms(10))
            .unwrap();
        store.clock().advance_ms(10);

        let entries = store.scan_prefix("", None);

        assert_eq!(collect_keys(&entries), ["b"]);
    }
}
