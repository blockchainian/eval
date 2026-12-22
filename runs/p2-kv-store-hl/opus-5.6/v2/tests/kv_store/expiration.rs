use p2_kv_store::WriteOptions;

use crate::{new_store, read_value, set_with_ttl, START_MILLIS};

mod visibility {
    use super::*;

    #[test]
    fn ends_exactly_at_the_expiration_timestamp() {
        let mut store = new_store();
        set_with_ttl(&mut store, "a", "1", 100);

        store.clock().advance(99);
        let entry = store.get("a").unwrap().unwrap();
        assert_eq!(entry.expires_at_millis, Some(START_MILLIS + 100));
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        store.clock().advance(1);
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("a"), Ok(false));
    }

    #[test]
    fn never_starts_with_a_zero_ttl() {
        let mut store = new_store();
        let options = WriteOptions::new().with_ttl_millis(0);

        let metadata = store.set_with_options("a", "1", &options).unwrap();

        assert_eq!(metadata.version, 1);
        assert_eq!(metadata.expires_at_millis, Some(START_MILLIS));
        assert_eq!(store.get("a"), Ok(None));
        assert!(store.is_empty());
    }

    #[test]
    fn counts_only_live_keys_among_mixed_ttls() {
        let mut store = new_store();
        set_with_ttl(&mut store, "short", "1", 10);
        set_with_ttl(&mut store, "long", "1", 100);
        store.set("forever", "1").unwrap();

        store.clock().advance(10);
        assert_eq!(store.len(), 2);

        store.clock().advance(90);
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
    }
}

mod expiration_timestamp {
    use super::*;

    #[test]
    fn saturates_on_overflow() {
        let mut store = new_store();
        let options = WriteOptions::new().with_ttl_millis(u64::MAX);

        let metadata = store.set_with_options("a", "1", &options).unwrap();
        assert_eq!(metadata.expires_at_millis, Some(u64::MAX));
        assert_eq!(store.len(), 1);

        store.clock().set(u64::MAX);
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn is_replaced_by_each_overwrite() {
        let mut store = new_store();
        set_with_ttl(&mut store, "a", "1", 10);
        set_with_ttl(&mut store, "b", "1", 10);

        set_with_ttl(&mut store, "a", "2", 100);
        store.set("b", "2").unwrap();
        store.clock().advance(50);

        assert_eq!(store.len(), 2);
        assert_eq!(store.remove_expired(), 0);

        store.clock().advance(50);
        assert_eq!(read_value(&store, "a"), None);
        assert_eq!(read_value(&store, "b").as_deref(), Some("2"));
    }
}

mod recreation {
    use super::*;

    #[test]
    fn resets_the_version_to_one() {
        let mut store = new_store();
        set_with_ttl(&mut store, "a", "1", 100);
        set_with_ttl(&mut store, "a", "2", 100);
        store.clock().advance(100);

        assert_eq!(store.set("a", "3").unwrap().version, 1);
        assert_eq!(store.len(), 1);
    }
}

mod cleanup {
    use super::*;

    #[test]
    fn removes_only_expired_entries_and_counts_them() {
        let mut store = new_store();
        set_with_ttl(&mut store, "a", "1", 10);
        set_with_ttl(&mut store, "b", "1", 20);
        set_with_ttl(&mut store, "c", "1", 30);
        store.set("d", "1").unwrap();
        store.clock().advance(20);

        assert_eq!(store.remove_expired(), 2);
        assert_eq!(store.remove_expired(), 0);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn removes_entries_for_good() {
        let mut store = new_store();
        set_with_ttl(&mut store, "a", "1", 10);
        store.clock().advance(10);
        store.remove_expired();

        store.clock().set(START_MILLIS);

        assert_eq!(store.get("a"), Ok(None));
    }

    #[test]
    fn in_a_transaction_does_not_expose_the_shadowed_entry() {
        let mut store = new_store();
        store.set("a", "outer").unwrap();
        store.begin();
        set_with_ttl(&mut store, "a", "inner", 10);
        store.clock().advance(10);

        assert_eq!(store.remove_expired(), 1);
        assert_eq!(store.remove_expired(), 0);
        assert_eq!(store.get("a"), Ok(None));

        store.rollback().unwrap();
        assert_eq!(read_value(&store, "a").as_deref(), Some("outer"));
    }

    #[test]
    fn in_a_transaction_stays_effective_after_commit() {
        let mut store = new_store();
        store.set("a", "outer").unwrap();
        store.begin();
        set_with_ttl(&mut store, "a", "inner", 10);
        store.clock().advance(10);
        store.remove_expired();

        store.commit().unwrap();

        assert_eq!(store.get("a"), Ok(None));
        assert!(store.is_empty());
    }

    #[test]
    fn in_a_transaction_leaves_outer_scopes_alone() {
        let mut store = new_store();
        set_with_ttl(&mut store, "base", "1", 10);
        store.begin();
        set_with_ttl(&mut store, "outer", "1", 10);
        store.begin();
        set_with_ttl(&mut store, "inner", "1", 10);
        store.clock().advance(10);

        assert_eq!(store.remove_expired(), 1);
        store.commit().unwrap();
        assert_eq!(store.remove_expired(), 1);
        store.commit().unwrap();
        assert_eq!(store.remove_expired(), 1);
    }
}
