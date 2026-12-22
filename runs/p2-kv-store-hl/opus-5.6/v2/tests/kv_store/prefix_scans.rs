use p2_kv_store::{KvStore, ManualClock};

use crate::{new_store, scan_keys, set_with_ttl};

fn store_with_keys(keys: &[&str]) -> KvStore<ManualClock> {
    let mut store = new_store();
    for key in keys {
        store.set(key, "committed").unwrap();
    }
    store
}

mod matching {
    use super::*;

    #[test]
    fn returns_every_key_in_order_for_an_empty_prefix() {
        let store = store_with_keys(&["b", "a:2", "é", "a:10", "Z"]);

        assert_eq!(scan_keys(&store, "", None), ["Z", "a:10", "a:2", "b", "é"]);
    }

    #[test]
    fn returns_only_keys_with_the_prefix() {
        let store = store_with_keys(&["user", "user:1", "user:2", "users", "use", "v"]);

        assert_eq!(scan_keys(&store, "user:", None), ["user:1", "user:2"]);
        assert_eq!(
            scan_keys(&store, "user", None),
            ["user", "user:1", "user:2", "users"]
        );
        assert!(scan_keys(&store, "missing", None).is_empty());
    }

    #[test]
    fn returns_full_entries() {
        let mut store = new_store();
        set_with_ttl(&mut store, "a", "1", 10);

        let scanned_entries = store.scan_prefix("a", None);

        assert_eq!(scanned_entries, [store.get("a").unwrap().unwrap()]);
    }
}

mod limits {
    use super::*;

    #[test]
    fn cap_the_number_of_entries() {
        let store = store_with_keys(&["a", "b", "c"]);

        assert!(scan_keys(&store, "", Some(0)).is_empty());
        assert_eq!(scan_keys(&store, "", Some(2)), ["a", "b"]);
        assert_eq!(scan_keys(&store, "", Some(10)), ["a", "b", "c"]);
    }

    #[test]
    fn do_not_count_expired_entries() {
        let mut store = store_with_keys(&["b", "c"]);
        set_with_ttl(&mut store, "a", "1", 0);

        assert_eq!(scan_keys(&store, "", Some(2)), ["b", "c"]);
    }
}

mod inside_transactions {
    use super::*;

    #[test]
    fn reflect_uncommitted_changes_without_duplicates() {
        let mut store = store_with_keys(&["a", "b", "d"]);
        store.begin();
        store.set("a", "uncommitted").unwrap();
        store.delete("b").unwrap();
        store.begin();
        store.set("c", "uncommitted").unwrap();
        store.set("a", "nested").unwrap();

        assert_eq!(scan_keys(&store, "", None), ["a", "c", "d"]);
        assert_eq!(store.scan_prefix("a", None)[0].value, b"nested");
        assert_eq!(scan_keys(&store, "", Some(2)), ["a", "c"]);
    }

    #[test]
    fn hide_a_committed_entry_shadowed_by_an_expired_one() {
        let mut store = store_with_keys(&["a", "b"]);
        store.begin();
        set_with_ttl(&mut store, "a", "1", 10);
        store.clock().advance(10);

        assert_eq!(scan_keys(&store, "", None), ["b"]);
    }
}
