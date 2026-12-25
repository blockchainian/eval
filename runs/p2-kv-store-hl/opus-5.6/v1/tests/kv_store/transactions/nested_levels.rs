use p2_kv_store::{KvStore, ManualClock};

use crate::support::{all_entries, entry, put_with_ttl, store_at};

mod two_levels {
    use super::*;

    #[test]
    fn depth_follows_begin_commit_and_rollback() {
        let mut store = store_at(0);
        let mut observed_depths = vec![store.transaction_depth()];

        store.begin_transaction();
        observed_depths.push(store.transaction_depth());
        store.begin_transaction();
        observed_depths.push(store.transaction_depth());
        store.commit().unwrap();
        observed_depths.push(store.transaction_depth());
        store.rollback().unwrap();
        observed_depths.push(store.transaction_depth());

        assert_eq!(observed_depths, [0, 1, 2, 1, 0]);
    }

    #[test]
    fn inner_transaction_reads_outer_uncommitted_writes() {
        let mut store = store_at(0);
        store.begin_transaction();
        store.put("key", "outer").unwrap();

        store.begin_transaction();

        assert_eq!(store.get("key"), Ok(Some(entry("key", "outer", 1, None))));
    }

    #[test]
    fn inner_delete_hides_outer_and_stored_entries() {
        let mut store = store_at(0);
        store.put("stored", "value").unwrap();
        store.begin_transaction();
        store.put("outer", "value").unwrap();
        store.begin_transaction();

        store.delete("stored").unwrap();
        store.delete("outer").unwrap();

        assert_eq!(store.get("stored"), Ok(None));
        assert_eq!(store.get("outer"), Ok(None));
        assert!(store.is_empty());
    }

    #[test]
    fn inner_rollback_with_outer_commit_keeps_only_outer_changes() {
        let mut store = store_at(0);
        store.begin_transaction();
        put_with_ttl(&mut store, "key", "outer", 100);
        store.begin_transaction();
        store.put("key", "inner").unwrap();
        store.put("inner only", "inner").unwrap();

        store.rollback().unwrap();
        store.commit().unwrap();

        assert_eq!(all_entries(&store), [entry("key", "outer", 1, Some(100))]);
    }

    #[test]
    fn inner_rollback_restores_a_key_deleted_by_the_outer_transaction_as_deleted() {
        let mut store = store_at(0);
        store.put("key", "stored").unwrap();
        store.begin_transaction();
        store.delete("key").unwrap();
        store.begin_transaction();
        store.put("key", "inner").unwrap();

        store.rollback().unwrap();

        assert_eq!(store.get("key"), Ok(None));
    }
}

/// The child's changes join the parent's, whichever of the two changed more keys.
mod committing_into_a_parent {
    use super::*;

    fn store_with_original_entries() -> KvStore<ManualClock> {
        let mut store = store_at(0);
        store.put("a", "original").unwrap();
        store.put("b", "original").unwrap();
        put_with_ttl(&mut store, "shared", "original", 100);

        store
    }

    /// Leaves only the parent open, after a child that changed more keys was committed.
    fn commit_child_with_more_changes(store: &mut KvStore<ManualClock>) {
        store.begin_transaction();
        store.put("shared", "parent").unwrap();

        store.begin_transaction();
        store.put("shared", "child").unwrap();
        store.put("a", "child").unwrap();
        store.delete("b").unwrap();
        store.put("c", "child").unwrap();
        store.commit().unwrap();
    }

    /// Leaves only the parent open, after a child that changed fewer keys was committed.
    fn commit_child_with_fewer_changes(store: &mut KvStore<ManualClock>) {
        store.begin_transaction();
        store.put("shared", "parent").unwrap();
        store.put("a", "parent").unwrap();
        store.delete("b").unwrap();
        store.put("c", "parent").unwrap();

        store.begin_transaction();
        store.put("shared", "child").unwrap();
        store.put("d", "child").unwrap();
        store.commit().unwrap();
    }

    #[test]
    fn larger_child_is_undone_by_outer_rollback() {
        let mut store = store_with_original_entries();
        let entries_before = all_entries(&store);
        commit_child_with_more_changes(&mut store);

        store.rollback().unwrap();

        assert_eq!(all_entries(&store), entries_before);
    }

    #[test]
    fn larger_child_is_kept_by_outer_commit() {
        let mut store = store_with_original_entries();
        commit_child_with_more_changes(&mut store);

        store.commit().unwrap();

        assert_eq!(
            all_entries(&store),
            [
                entry("a", "child", 2, None),
                entry("c", "child", 1, None),
                entry("shared", "child", 3, None),
            ]
        );
    }

    #[test]
    fn smaller_child_is_undone_by_outer_rollback() {
        let mut store = store_with_original_entries();
        let entries_before = all_entries(&store);
        commit_child_with_fewer_changes(&mut store);

        store.rollback().unwrap();

        assert_eq!(all_entries(&store), entries_before);
    }

    #[test]
    fn smaller_child_is_kept_by_outer_commit() {
        let mut store = store_with_original_entries();
        commit_child_with_fewer_changes(&mut store);

        store.commit().unwrap();

        assert_eq!(
            all_entries(&store),
            [
                entry("a", "parent", 2, None),
                entry("c", "parent", 1, None),
                entry("d", "child", 1, None),
                entry("shared", "child", 3, None),
            ]
        );
    }
}

mod three_levels {
    use super::*;

    /// Creates a store with a transaction open at depth 3, where every level overwrote "key".
    fn store_changed_at_every_level() -> KvStore<ManualClock> {
        let mut store = store_at(0);
        store.put("key", "stored").unwrap();
        for level_value in ["level 1", "level 2", "level 3"] {
            store.begin_transaction();
            store.put("key", level_value).unwrap();
        }

        store
    }

    #[test]
    fn each_rollback_uncovers_the_enclosing_level() {
        let mut store = store_changed_at_every_level();
        let mut uncovered_entries = Vec::new();

        while store.transaction_depth() > 0 {
            store.rollback().unwrap();
            uncovered_entries.extend(store.get("key").unwrap());
        }

        assert_eq!(
            uncovered_entries,
            [
                entry("key", "level 2", 3, None),
                entry("key", "level 1", 2, None),
                entry("key", "stored", 1, None),
            ]
        );
    }

    #[test]
    fn committing_every_level_keeps_the_innermost_change() {
        let mut store = store_changed_at_every_level();

        for _ in 0..3 {
            store.commit().unwrap();
        }

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.get("key"), Ok(Some(entry("key", "level 3", 4, None))));
    }

    #[test]
    fn middle_rollback_discards_the_committed_innermost_level() {
        let mut store = store_changed_at_every_level();

        store.commit().unwrap();
        store.rollback().unwrap();
        store.commit().unwrap();

        assert_eq!(store.get("key"), Ok(Some(entry("key", "level 1", 2, None))));
    }
}

mod large_depth {
    use super::*;

    const DEPTH: usize = 10_000;

    /// Every level overwrites one shared key and adds a key of its own.
    fn open_transactions_with_changes(store: &mut KvStore<ManualClock>) {
        for level in 1..=DEPTH {
            store.begin_transaction();
            store.put("shared", level.to_string()).unwrap();
            store.put(&format!("level {level}"), "value").unwrap();
        }
    }

    #[test]
    fn every_level_can_be_committed() {
        let mut store = store_at(0);
        open_transactions_with_changes(&mut store);
        assert_eq!(store.transaction_depth(), DEPTH);

        for _ in 0..DEPTH {
            store.commit().unwrap();
        }

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.len(), DEPTH + 1);
        assert_eq!(
            store.get("shared"),
            Ok(Some(entry("shared", "10000", 10_000, None)))
        );
    }

    #[test]
    fn every_level_can_be_rolled_back() {
        let mut store = store_at(0);
        store.put("shared", "stored").unwrap();
        open_transactions_with_changes(&mut store);

        for _ in 0..DEPTH {
            store.rollback().unwrap();
        }

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(all_entries(&store), [entry("shared", "stored", 1, None)]);
    }
}
