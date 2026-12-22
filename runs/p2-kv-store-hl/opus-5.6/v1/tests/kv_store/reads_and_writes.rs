use p2_kv_store::{Entry, EntryMetadata, PutOptions, StoreError};

use crate::{create_store, read_value, read_version};

mod put_and_get {
    use super::*;

    #[test]
    fn returns_the_full_entry() {
        let mut store = create_store();

        let metadata = store.put("user", "alice").unwrap();

        let expected_metadata = EntryMetadata {
            version: 1,
            expires_at_ms: None,
        };
        let expected_entry = Entry {
            key: "user".to_owned(),
            value: b"alice".to_vec(),
            version: 1,
            expires_at_ms: None,
        };
        assert_eq!(metadata, expected_metadata);
        assert_eq!(store.get("user").unwrap(), Some(expected_entry));
    }

    #[test]
    fn returns_none_for_a_missing_key() {
        assert_eq!(create_store().get("missing"), Ok(None));
    }

    #[test]
    fn stores_arbitrary_bytes() {
        let mut store = create_store();
        let non_utf8_bytes = vec![0x00, 0xff, 0xfe, 0x80];

        store.put("binary", non_utf8_bytes.clone()).unwrap();
        store.put("empty", Vec::new()).unwrap();

        assert_eq!(read_value(&store, "binary"), Some(non_utf8_bytes));
        assert_eq!(read_value(&store, "empty"), Some(Vec::new()));
    }

    #[test]
    fn overwriting_increments_only_that_keys_version() {
        let mut store = create_store();
        store.put("a", "1").unwrap();
        store.put("b", "1").unwrap();

        store.put("a", "2").unwrap();
        let third_write = store.put("a", "3").unwrap();

        assert_eq!(third_write.version, 3);
        assert_eq!(read_value(&store, "a"), Some(b"3".to_vec()));
        assert_eq!(read_version(&store, "b"), Some(1));
    }
}

mod delete {
    use super::*;

    #[test]
    fn reports_whether_a_live_entry_was_removed() {
        let mut store = create_store();
        store.put("user", "alice").unwrap();

        assert_eq!(store.delete("user"), Ok(true));
        assert_eq!(store.delete("user"), Ok(false));
        assert_eq!(store.get("user"), Ok(None));
    }

    #[test]
    fn resets_the_version_of_a_recreated_key() {
        let mut store = create_store();
        store.put("user", "alice").unwrap();
        store.put("user", "bob").unwrap();
        store.delete("user").unwrap();

        let metadata = store.put("user", "carol").unwrap();

        assert_eq!(metadata.version, 1);
    }
}

mod counting {
    use super::*;

    #[test]
    fn tracks_live_entries() {
        let mut store = create_store();
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());

        store.put("a", "1").unwrap();
        store.put("b", "1").unwrap();
        store.put("a", "2").unwrap();
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        store.delete("a").unwrap();
        store.delete("b").unwrap();
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }
}

mod empty_key {
    use super::*;

    #[test]
    fn is_rejected_by_every_keyed_operation() {
        let mut store = create_store();

        assert_eq!(store.get(""), Err(StoreError::EmptyKey));
        assert_eq!(store.put("", "x"), Err(StoreError::EmptyKey));
        assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
        assert!(store.is_empty());
    }

    #[test]
    fn takes_precedence_over_failing_preconditions() {
        let mut store = create_store();
        let failing_options = PutOptions::new().only_if_present().expected_version(9);

        let result = store.put_with_options("", "x", failing_options);

        assert_eq!(result, Err(StoreError::EmptyKey));
    }
}
