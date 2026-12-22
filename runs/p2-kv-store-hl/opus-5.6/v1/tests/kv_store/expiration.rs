use p2_kv_store::PutOptions;

use crate::{collect_keys, create_store, read_value, read_version, START_MS};

mod ttl {
    use super::*;

    #[test]
    fn expires_exactly_at_the_expiration_timestamp() {
        let mut store = create_store();

        let metadata = store
            .put_with_options("session", "token", PutOptions::new().ttl_ms(100))
            .unwrap();
        assert_eq!(metadata.expires_at_ms, Some(START_MS + 100));

        store.clock().advance_ms(99);
        let entry_before_expiry = store.get("session").unwrap().unwrap();
        assert_eq!(entry_before_expiry.expires_at_ms, Some(START_MS + 100));

        store.clock().advance_ms(1);
        assert_eq!(store.get("session"), Ok(None));
    }

    #[test]
    fn of_zero_expires_immediately() {
        let mut store = create_store();

        let metadata = store
            .put_with_options("session", "token", PutOptions::new().ttl_ms(0))
            .unwrap();

        assert_eq!(metadata.version, 1);
        assert_eq!(metadata.expires_at_ms, Some(START_MS));
        assert_eq!(store.get("session"), Ok(None));
    }

    #[test]
    fn saturates_on_overflow() {
        let mut store = create_store();

        let metadata = store
            .put_with_options("session", "token", PutOptions::new().ttl_ms(u64::MAX))
            .unwrap();

        assert_eq!(metadata.expires_at_ms, Some(u64::MAX));
    }

    #[test]
    fn is_cleared_by_a_write_without_ttl() {
        let mut store = create_store();
        store
            .put_with_options("session", "old", PutOptions::new().ttl_ms(10))
            .unwrap();

        let metadata = store.put("session", "new").unwrap();
        store.clock().set_ms(u64::MAX);

        assert_eq!(metadata.version, 2);
        assert_eq!(metadata.expires_at_ms, None);
        assert_eq!(read_value(&store, "session"), Some(b"new".to_vec()));
    }
}

mod expired_entries {
    use super::*;

    #[test]
    fn are_invisible_to_scans_counts_and_deletes() {
        let mut store = create_store();
        store
            .put_with_options("session", "token", PutOptions::new().ttl_ms(10))
            .unwrap();
        store.clock().advance_ms(10);

        assert!(store.scan_prefix("", None).is_empty());
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
        assert_eq!(store.delete("session"), Ok(false));
    }

    #[test]
    fn are_recreated_at_version_one() {
        let mut store = create_store();
        store.put("session", "first").unwrap();
        store
            .put_with_options("session", "second", PutOptions::new().ttl_ms(10))
            .unwrap();
        assert_eq!(read_version(&store, "session"), Some(2));
        store.clock().advance_ms(10);

        let metadata = store.put("session", "third").unwrap();

        assert_eq!(metadata.version, 1);
    }
}

mod remove_expired {
    use super::*;

    #[test]
    fn removes_only_expired_entries_and_counts_them() {
        let mut store = create_store();
        store.put("permanent", "x").unwrap();
        store
            .put_with_options("long", "x", PutOptions::new().ttl_ms(100))
            .unwrap();
        store
            .put_with_options("short-1", "x", PutOptions::new().ttl_ms(10))
            .unwrap();
        store
            .put_with_options("short-2", "x", PutOptions::new().ttl_ms(10))
            .unwrap();
        store.clock().advance_ms(10);

        assert_eq!(store.remove_expired(), 2);
        assert_eq!(store.remove_expired(), 0);
        let remaining_entries = store.scan_prefix("", None);
        assert_eq!(collect_keys(&remaining_entries), ["long", "permanent"]);
    }

    #[test]
    fn physically_removes_entries() {
        let mut store = create_store();
        store
            .put_with_options("session", "token", PutOptions::new().ttl_ms(10))
            .unwrap();
        store.clock().advance_ms(10);

        store.remove_expired();
        store.clock().set_ms(START_MS);

        assert_eq!(store.get("session"), Ok(None));
    }

    #[test]
    fn inside_a_transaction_leaves_outer_scopes_untouched() {
        let mut store = create_store();
        store
            .put_with_options("committed", "x", PutOptions::new().ttl_ms(10))
            .unwrap();
        store.begin_transaction();
        store
            .put_with_options("outer", "x", PutOptions::new().ttl_ms(10))
            .unwrap();
        store.begin_transaction();
        store
            .put_with_options("inner", "x", PutOptions::new().ttl_ms(10))
            .unwrap();
        store.clock().advance_ms(10);

        assert_eq!(store.remove_expired(), 1);
        store.rollback_transaction().unwrap();
        assert_eq!(store.remove_expired(), 1);
        store.rollback_transaction().unwrap();
        assert_eq!(store.remove_expired(), 1);
    }

    #[test]
    fn inside_a_transaction_keeps_shadowed_entries_hidden() {
        let mut store = create_store();
        store.put("config", "committed").unwrap();
        store.begin_transaction();
        store
            .put_with_options("config", "temporary", PutOptions::new().ttl_ms(10))
            .unwrap();
        store.clock().advance_ms(10);
        assert_eq!(store.get("config"), Ok(None));

        assert_eq!(store.remove_expired(), 1);
        assert_eq!(store.remove_expired(), 0);
        assert_eq!(store.get("config"), Ok(None));
        assert!(store.is_empty());

        store.commit_transaction().unwrap();
        assert_eq!(store.get("config"), Ok(None));
    }

    #[test]
    fn inside_a_transaction_is_undone_by_rollback() {
        let mut store = create_store();
        store.put("config", "committed").unwrap();
        store.begin_transaction();
        store
            .put_with_options("config", "temporary", PutOptions::new().ttl_ms(0))
            .unwrap();
        store.remove_expired();

        store.rollback_transaction().unwrap();

        assert_eq!(read_value(&store, "config"), Some(b"committed".to_vec()));
    }
}
