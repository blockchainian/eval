use p2_kv_store::{Entry, KvError, WriteMetadata};

use crate::{new_store, read_value};

mod reads_and_writes {
    use super::*;

    #[test]
    fn returns_the_full_entry_after_a_write() {
        let mut store = new_store();

        let metadata = store.set("user", "alice").unwrap();

        assert_eq!(
            metadata,
            WriteMetadata {
                version: 1,
                expires_at_millis: None
            }
        );
        assert_eq!(
            store.get("user").unwrap(),
            Some(Entry {
                key: "user".to_owned(),
                value: b"alice".to_vec(),
                version: 1,
                expires_at_millis: None,
            })
        );
    }

    #[test]
    fn returns_none_for_a_missing_key() {
        assert_eq!(new_store().get("missing"), Ok(None));
    }

    #[test]
    fn stores_arbitrary_bytes() {
        let mut store = new_store();
        let non_utf8_bytes = vec![0x00, 0xff, 0xfe];

        store.set("binary", non_utf8_bytes.clone()).unwrap();
        store.set("empty", Vec::new()).unwrap();

        assert_eq!(store.get("binary").unwrap().unwrap().value, non_utf8_bytes);
        assert!(store.get("empty").unwrap().unwrap().value.is_empty());
    }

    #[test]
    fn increments_only_the_overwritten_key_version() {
        let mut store = new_store();
        store.set("a", "1").unwrap();

        assert_eq!(store.set("a", "2").unwrap().version, 2);
        assert_eq!(store.set("a", "3").unwrap().version, 3);
        assert_eq!(store.set("b", "1").unwrap().version, 1);
        assert_eq!(read_value(&store, "a").as_deref(), Some("3"));
    }
}

mod deletes {
    use super::*;

    #[test]
    fn reports_whether_a_live_key_was_removed() {
        let mut store = new_store();
        store.set("a", "1").unwrap();

        assert_eq!(store.delete("a"), Ok(true));
        assert_eq!(store.get("a"), Ok(None));
        assert_eq!(store.delete("a"), Ok(false));
    }

    #[test]
    fn resets_the_version_when_the_key_is_recreated() {
        let mut store = new_store();
        store.set("a", "1").unwrap();
        store.set("a", "2").unwrap();
        store.delete("a").unwrap();

        assert_eq!(store.set("a", "3").unwrap().version, 1);
    }
}

mod counting {
    use super::*;

    #[test]
    fn tracks_live_keys() {
        let mut store = new_store();
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);

        store.set("a", "1").unwrap();
        store.set("a", "2").unwrap();
        store.set("b", "1").unwrap();
        assert!(!store.is_empty());
        assert_eq!(store.len(), 2);

        store.delete("a").unwrap();
        store.delete("b").unwrap();
        assert!(store.is_empty());
        assert_eq!(store.len(), 0);
    }
}

mod empty_keys {
    use super::*;

    #[test]
    fn are_rejected_by_every_key_operation() {
        let mut store = new_store();

        assert_eq!(store.get(""), Err(KvError::EmptyKey));
        assert_eq!(store.set("", "x"), Err(KvError::EmptyKey));
        assert_eq!(store.delete(""), Err(KvError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
        assert!(store.is_empty());
    }
}
