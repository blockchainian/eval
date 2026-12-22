use p2_kv_store::{PutOptions, StoreError};

use crate::{create_store, read_value, read_version};

mod without_an_active_transaction {
    use super::*;

    #[test]
    fn commit_and_rollback_fail() {
        let mut store = create_store();

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(
            store.commit_transaction(),
            Err(StoreError::NoActiveTransaction)
        );
        assert_eq!(
            store.rollback_transaction(),
            Err(StoreError::NoActiveTransaction)
        );
    }
}

mod single_level {
    use super::*;

    #[test]
    fn reads_its_own_writes_and_deletes() {
        let mut store = create_store();
        store.put("kept", "committed").unwrap();
        store.put("deleted", "committed").unwrap();
        store.begin_transaction();

        let metadata = store.put("kept", "uncommitted").unwrap();
        assert_eq!(store.delete("deleted"), Ok(true));

        assert_eq!(metadata.version, 2);
        assert_eq!(read_value(&store, "kept"), Some(b"uncommitted".to_vec()));
        assert_eq!(store.get("deleted"), Ok(None));
        assert_eq!(store.delete("deleted"), Ok(false));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn commit_makes_changes_permanent() {
        let mut store = create_store();
        store.put("deleted", "committed").unwrap();
        store.begin_transaction();
        store.put("created", "new").unwrap();
        store.delete("deleted").unwrap();

        store.commit_transaction().unwrap();

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(read_value(&store, "created"), Some(b"new".to_vec()));
        assert_eq!(store.get("deleted"), Ok(None));
    }

    #[test]
    fn rollback_restores_the_store() {
        let mut store = create_store();
        store.put("overwritten", "committed").unwrap();
        store.put("deleted", "committed").unwrap();
        let entries_before = store.scan_prefix("", None);
        store.begin_transaction();
        store.put("created", "new").unwrap();
        store.put("overwritten", "new").unwrap();
        store.delete("deleted").unwrap();

        store.rollback_transaction().unwrap();

        assert_eq!(store.transaction_depth(), 0);
        assert_eq!(store.scan_prefix("", None), entries_before);
    }

    #[test]
    fn deleting_everything_makes_the_view_empty() {
        let mut store = create_store();
        store.put("only", "committed").unwrap();
        store.begin_transaction();
        store.delete("only").unwrap();

        assert!(store.is_empty());

        store.rollback_transaction().unwrap();
        assert!(!store.is_empty());
    }

    #[test]
    fn committed_ttl_keeps_its_original_expiration() {
        let mut store = create_store();
        store.begin_transaction();
        store
            .put_with_options("session", "token", PutOptions::new().ttl_ms(100))
            .unwrap();
        store.clock().advance_ms(60);
        store.commit_transaction().unwrap();

        store.clock().advance_ms(39);
        assert!(store.get("session").unwrap().is_some());

        store.clock().advance_ms(1);
        assert_eq!(store.get("session"), Ok(None));
    }
}

mod two_levels {
    use super::*;

    #[test]
    fn inner_sees_outer_changes_and_shadows_them_with_deletes() {
        let mut store = create_store();
        store.begin_transaction();
        store.put("key", "outer").unwrap();
        store.begin_transaction();
        assert_eq!(read_value(&store, "key"), Some(b"outer".to_vec()));

        store.delete("key").unwrap();
        assert_eq!(store.get("key"), Ok(None));

        store.rollback_transaction().unwrap();
        assert_eq!(read_value(&store, "key"), Some(b"outer".to_vec()));
    }

    #[test]
    fn inner_commit_then_outer_rollback_discards_everything() {
        let mut store = create_store();
        store.put("key", "committed").unwrap();
        store.begin_transaction();
        store.begin_transaction();
        store.put("key", "inner").unwrap();
        store.put("created", "inner").unwrap();

        store.commit_transaction().unwrap();
        assert_eq!(store.transaction_depth(), 1);
        assert_eq!(read_value(&store, "key"), Some(b"inner".to_vec()));

        store.rollback_transaction().unwrap();
        assert_eq!(read_value(&store, "key"), Some(b"committed".to_vec()));
        assert_eq!(store.get("created"), Ok(None));
    }

    #[test]
    fn inner_rollback_then_outer_commit_keeps_only_outer_changes() {
        let mut store = create_store();
        store.begin_transaction();
        store.put("key", "outer").unwrap();
        store.begin_transaction();
        store.put("key", "inner").unwrap();
        store.put("created", "inner").unwrap();

        store.rollback_transaction().unwrap();
        store.commit_transaction().unwrap();

        assert_eq!(read_value(&store, "key"), Some(b"outer".to_vec()));
        assert_eq!(read_version(&store, "key"), Some(1));
        assert_eq!(store.get("created"), Ok(None));
    }

    #[test]
    fn inner_delete_reaches_the_store_through_both_commits() {
        let mut store = create_store();
        store.put("key", "committed").unwrap();
        store.begin_transaction();
        store.put("key", "outer").unwrap();
        store.begin_transaction();
        store.delete("key").unwrap();

        store.commit_transaction().unwrap();
        assert_eq!(store.get("key"), Ok(None));

        store.commit_transaction().unwrap();
        assert_eq!(store.get("key"), Ok(None));
    }
}

mod three_levels {
    use super::*;

    #[test]
    fn full_commit_applies_every_level() {
        let mut store = create_store();
        store.put("key", "level 0").unwrap();
        for level in 1..=3 {
            store.begin_transaction();
            assert_eq!(store.transaction_depth(), level);
            store.put("key", format!("level {level}")).unwrap();
            store.put(&format!("created:{level}"), "x").unwrap();
        }

        for remaining_depth in (0..3).rev() {
            store.commit_transaction().unwrap();
            assert_eq!(store.transaction_depth(), remaining_depth);
        }

        assert_eq!(read_value(&store, "key"), Some(b"level 3".to_vec()));
        assert_eq!(read_version(&store, "key"), Some(4));
        assert_eq!(store.scan_prefix("created:", None).len(), 3);
    }

    #[test]
    fn rollbacks_restore_one_level_at_a_time() {
        let mut store = create_store();
        store.put("key", "level 0").unwrap();
        store.begin_transaction();
        store.put("key", "level 1").unwrap();
        store.begin_transaction();
        store.delete("key").unwrap();
        store.begin_transaction();
        let recreated = store.put("key", "level 3").unwrap();
        assert_eq!(recreated.version, 1);

        store.rollback_transaction().unwrap();
        assert_eq!(store.get("key"), Ok(None));

        store.rollback_transaction().unwrap();
        assert_eq!(read_value(&store, "key"), Some(b"level 1".to_vec()));

        store.rollback_transaction().unwrap();
        assert_eq!(read_value(&store, "key"), Some(b"level 0".to_vec()));
    }

    #[test]
    fn middle_rollback_discards_the_committed_innermost_changes() {
        let mut store = create_store();
        store.begin_transaction();
        store.put("outer", "x").unwrap();
        store.begin_transaction();
        store.put("middle", "x").unwrap();
        store.begin_transaction();
        store.put("inner", "x").unwrap();

        store.commit_transaction().unwrap();
        store.rollback_transaction().unwrap();
        store.commit_transaction().unwrap();

        assert_eq!(read_value(&store, "outer"), Some(b"x".to_vec()));
        assert_eq!(store.get("middle"), Ok(None));
        assert_eq!(store.get("inner"), Ok(None));
    }
}
