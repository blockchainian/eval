use p2_kv_store::{KvError, KvStore, ManualClock};

use crate::{new_store, read_value, read_version, set_with_ttl};

fn store_with_base_entry() -> KvStore<ManualClock> {
    let mut store = new_store();
    store.set("a", "base").unwrap();
    store
}

mod without_an_active_transaction {
    use super::*;

    #[test]
    fn commit_and_rollback_fail() {
        let mut store = new_store();

        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
        assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));

        store.begin();
        store.commit().unwrap();
        assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
    }
}

mod depth {
    use super::*;

    #[test]
    fn follows_begin_commit_and_rollback() {
        let mut store = new_store();
        assert_eq!(store.transaction_depth(), 0);

        store.begin();
        store.begin();
        store.begin();
        assert_eq!(store.transaction_depth(), 3);

        store.commit().unwrap();
        assert_eq!(store.transaction_depth(), 2);

        store.rollback().unwrap();
        assert_eq!(store.transaction_depth(), 1);
    }

    #[test]
    fn can_be_very_large() {
        const DEPTH: usize = 100_000;
        let mut store = store_with_base_entry();
        for _ in 0..DEPTH {
            store.begin();
        }
        store.set("a", "deep").unwrap();
        assert_eq!(read_value(&store, "a").as_deref(), Some("deep"));

        for _ in 1..DEPTH {
            store.commit().unwrap();
        }
        store.rollback().unwrap();

        assert_eq!(read_value(&store, "a").as_deref(), Some("base"));
    }
}

mod single_level {
    use super::*;

    #[test]
    fn reads_its_own_writes_and_deletes() {
        let mut store = store_with_base_entry();
        store.set("b", "base").unwrap();
        store.begin();

        assert_eq!(store.set("a", "changed").unwrap().version, 2);
        assert_eq!(store.delete("b"), Ok(true));
        assert_eq!(store.delete("b"), Ok(false));

        assert_eq!(read_value(&store, "a").as_deref(), Some("changed"));
        assert_eq!(read_value(&store, "b"), None);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn commit_makes_changes_permanent() {
        let mut store = store_with_base_entry();
        store.begin();
        store.delete("a").unwrap();
        store.set("b", "new").unwrap();

        store.commit().unwrap();

        assert_eq!(read_value(&store, "a"), None);
        assert_eq!(read_value(&store, "b").as_deref(), Some("new"));
    }

    #[test]
    fn rollback_restores_values_versions_and_counts() {
        let mut store = store_with_base_entry();
        store.begin();
        store.set("a", "changed").unwrap();
        store.set("a", "changed again").unwrap();
        store.delete("a").unwrap();
        store.set("b", "new").unwrap();

        store.rollback().unwrap();

        assert_eq!(read_value(&store, "a").as_deref(), Some("base"));
        assert_eq!(read_version(&store, "a"), Some(1));
        assert_eq!(read_value(&store, "b"), None);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn rollback_restores_the_original_ttl() {
        let mut store = new_store();
        set_with_ttl(&mut store, "a", "base", 10);
        store.begin();
        store.set("a", "forever").unwrap();
        store.clock().advance(10);
        assert_eq!(store.len(), 1);

        store.rollback().unwrap();

        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.len(), 0);
        assert_eq!(store.remove_expired(), 1);
    }

    #[test]
    fn recreating_a_deleted_key_restarts_its_version() {
        let mut store = store_with_base_entry();
        store.set("a", "second").unwrap();
        store.begin();
        store.delete("a").unwrap();

        assert_eq!(store.set("a", "recreated").unwrap().version, 1);
    }

    #[test]
    fn delete_if_version_can_be_rolled_back() {
        let mut store = store_with_base_entry();
        store.begin();
        store.delete_if_version("a", 1).unwrap();
        assert!(store.is_empty());

        store.rollback().unwrap();

        assert_eq!(read_value(&store, "a").as_deref(), Some("base"));
    }
}

mod two_levels {
    use super::*;

    #[test]
    fn inner_delete_shadows_outer_write_until_rollback() {
        let mut store = store_with_base_entry();
        store.begin();
        store.set("a", "outer").unwrap();
        store.begin();
        store.delete("a").unwrap();
        assert_eq!(read_value(&store, "a"), None);

        store.rollback().unwrap();

        assert_eq!(read_value(&store, "a").as_deref(), Some("outer"));
    }

    #[test]
    fn outer_rollback_discards_an_inner_commit() {
        let mut store = store_with_base_entry();
        store.begin();
        store.set("a", "outer").unwrap();
        store.begin();
        store.set("a", "inner").unwrap();
        store.set("b", "inner").unwrap();
        store.set("c", "inner").unwrap();

        store.commit().unwrap();
        assert_eq!(read_value(&store, "a").as_deref(), Some("inner"));
        assert_eq!(read_version(&store, "a"), Some(3));

        store.rollback().unwrap();
        assert_eq!(read_value(&store, "a").as_deref(), Some("base"));
        assert_eq!(read_version(&store, "a"), Some(1));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn outer_commit_keeps_only_outer_changes_after_an_inner_rollback() {
        let mut store = store_with_base_entry();
        store.begin();
        store.set("a", "outer").unwrap();
        store.begin();
        store.set("a", "inner").unwrap();
        store.set("b", "inner").unwrap();

        store.rollback().unwrap();
        store.commit().unwrap();

        assert_eq!(read_value(&store, "a").as_deref(), Some("outer"));
        assert_eq!(read_value(&store, "b"), None);
    }
}

mod three_levels {
    use super::*;

    fn store_with_three_open_levels() -> KvStore<ManualClock> {
        let mut store = store_with_base_entry();
        store.begin();
        store.set("a", "first").unwrap();
        store.set("b", "first").unwrap();
        store.begin();
        store.delete("a").unwrap();
        store.begin();
        store.set("a", "third").unwrap();
        store.set("c", "third").unwrap();
        store
    }

    #[test]
    fn full_commit_keeps_the_innermost_changes() {
        let mut store = store_with_three_open_levels();

        store.commit().unwrap();
        store.commit().unwrap();
        store.commit().unwrap();

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(read_value(&store, "a").as_deref(), Some("third"));
        assert_eq!(read_value(&store, "b").as_deref(), Some("first"));
        assert_eq!(read_value(&store, "c").as_deref(), Some("third"));
    }

    #[test]
    fn each_rollback_restores_the_enclosing_level() {
        let mut store = store_with_three_open_levels();

        store.rollback().unwrap();
        assert_eq!(read_value(&store, "a"), None);
        assert_eq!(read_value(&store, "c"), None);

        store.rollback().unwrap();
        assert_eq!(read_value(&store, "a").as_deref(), Some("first"));

        store.rollback().unwrap();
        assert_eq!(read_value(&store, "a").as_deref(), Some("base"));
        assert_eq!(read_value(&store, "b"), None);
    }

    #[test]
    fn middle_rollback_discards_the_committed_innermost_level() {
        let mut store = store_with_three_open_levels();

        store.commit().unwrap();
        store.rollback().unwrap();
        store.commit().unwrap();

        assert_eq!(read_value(&store, "a").as_deref(), Some("first"));
        assert_eq!(read_value(&store, "b").as_deref(), Some("first"));
        assert_eq!(read_value(&store, "c"), None);
    }
}
