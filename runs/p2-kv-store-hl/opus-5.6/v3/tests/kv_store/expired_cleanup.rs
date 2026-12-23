use crate::support::{all_entries, entry, put_with_ttl, store_at};

mod outside_transactions {
    use super::*;

    #[test]
    fn removes_and_counts_only_expired_entries() {
        let mut store = store_at(0);
        put_with_ttl(&mut store, "expired 1", "value", 50);
        put_with_ttl(&mut store, "expired 2", "value", 100);
        put_with_ttl(&mut store, "live", "value", 101);
        store.put("permanent", "value").unwrap();
        store.clock().advance_ms(100);

        let removed_count = store.remove_expired();

        assert_eq!(removed_count, 2);
        assert_eq!(
            all_entries(&store),
            [
                entry("live", "value", 1, Some(101)),
                entry("permanent", "value", 1, None),
            ]
        );
    }

    #[test]
    fn repeated_cleanup_finds_nothing_more() {
        let mut store = store_at(0);
        put_with_ttl(&mut store, "key", "value", 0);
        store.remove_expired();

        assert_eq!(store.remove_expired(), 0);
    }

    #[test]
    fn removed_entry_stays_absent_when_the_clock_moves_back() {
        let mut store = store_at(0);
        put_with_ttl(&mut store, "key", "value", 100);
        store.clock().set_ms(100);
        store.remove_expired();

        store.clock().set_ms(0);

        assert_eq!(store.get("key"), Ok(None));
    }

    #[test]
    fn overwritten_ttl_is_not_cleaned_up() {
        let mut store = store_at(0);
        put_with_ttl(&mut store, "key", "temporary", 100);
        store.put("key", "permanent").unwrap();
        store.clock().advance_ms(100);

        let removed_count = store.remove_expired();

        assert_eq!(removed_count, 0);
        assert_eq!(store.len(), 1);
    }
}

mod inside_transactions {
    use super::*;

    #[test]
    fn counts_only_entries_written_in_the_innermost_transaction() {
        let mut store = store_at(0);
        put_with_ttl(&mut store, "stored", "value", 100);
        store.begin_transaction();
        put_with_ttl(&mut store, "outer", "value", 100);
        store.begin_transaction();
        put_with_ttl(&mut store, "inner", "value", 100);
        store.clock().advance_ms(100);

        let removed_in_inner = store.remove_expired();
        store.commit().unwrap();
        let removed_in_outer = store.remove_expired();
        store.commit().unwrap();
        let removed_in_store = store.remove_expired();

        assert_eq!(
            [removed_in_inner, removed_in_outer, removed_in_store],
            [1, 1, 1]
        );
    }

    #[test]
    fn counts_entries_of_a_committed_nested_transaction() {
        let mut store = store_at(0);
        store.begin_transaction();
        store.begin_transaction();
        put_with_ttl(&mut store, "key", "value", 100);
        store.commit().unwrap();
        store.clock().advance_ms(100);

        assert_eq!(store.remove_expired(), 1);
    }

    #[test]
    fn does_not_expose_the_shadowed_outer_entry() {
        let mut store = store_at(0);
        store.put("key", "stored").unwrap();
        store.begin_transaction();
        put_with_ttl(&mut store, "key", "temporary", 100);
        store.clock().advance_ms(100);

        let removed_count = store.remove_expired();

        assert_eq!(removed_count, 1);
        assert_eq!(store.get("key"), Ok(None));
        assert!(store.is_empty());
    }

    #[test]
    fn removal_survives_commit() {
        let mut store = store_at(0);
        store.put("key", "stored").unwrap();
        store.begin_transaction();
        put_with_ttl(&mut store, "key", "temporary", 100);
        store.clock().advance_ms(100);
        store.remove_expired();

        store.commit().unwrap();

        assert_eq!(store.get("key"), Ok(None));
        assert_eq!(store.remove_expired(), 0);
    }

    #[test]
    fn removal_is_undone_by_rollback() {
        let mut store = store_at(0);
        store.put("key", "stored").unwrap();
        store.begin_transaction();
        put_with_ttl(&mut store, "key", "temporary", 100);
        store.clock().advance_ms(100);
        store.remove_expired();

        store.rollback().unwrap();

        assert_eq!(store.get("key"), Ok(Some(entry("key", "stored", 1, None))));
    }
}
