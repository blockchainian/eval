use p2_kv_store::{Clock, Entry, EntryMeta, KvError, ManualClock, Store, WriteOptions};

mod writes_and_reads {
    use super::*;

    #[test]
    fn set_returns_version_one_without_expiry() {
        let mut store = Store::with_clock(ManualClock::new(1_000));

        let meta = store.set("alpha", b"one".to_vec()).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: None,
            }
        );
    }

    #[test]
    fn get_returns_full_entry() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("alpha", b"one".to_vec()).unwrap();

        let entry = store.get("alpha").unwrap();

        assert_eq!(
            entry,
            Some(Entry {
                key: "alpha".to_string(),
                value: b"one".to_vec(),
                version: 1,
                expires_at: None,
            })
        );
    }

    #[test]
    fn get_returns_none_for_missing_key() {
        let store = Store::with_clock(ManualClock::new(1_000));

        assert_eq!(store.get("missing"), Ok(None));
    }

    #[test]
    fn store_arbitrary_bytes() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        let bytes: Vec<u8> = vec![0, 255, 10, 13, 0xC3, 0x28];

        store.set("binary", bytes.clone()).unwrap();

        assert_eq!(store.get("binary").unwrap().unwrap().value, bytes);
    }

    #[test]
    fn store_empty_value() {
        let mut store = Store::with_clock(ManualClock::new(1_000));

        store.set("blank", Vec::<u8>::new()).unwrap();

        let entry = store.get("blank").unwrap().unwrap();
        assert!(entry.value.is_empty());
        assert_eq!(entry.version, 1);
    }

    #[test]
    fn keep_keys_independent() {
        let mut store = Store::with_clock(ManualClock::new(1_000));

        store.set("a", b"1".to_vec()).unwrap();
        store.set("b", b"2".to_vec()).unwrap();
        store.set("a", b"3".to_vec()).unwrap();

        let b = store.get("b").unwrap().unwrap();
        assert_eq!(b.value, b"2".to_vec());
        assert_eq!(b.version, 1);
    }

    #[test]
    fn set_with_default_options_matches_set() {
        let mut store = Store::with_clock(ManualClock::new(1_000));

        let meta = store
            .set_with("alpha", b"one".to_vec(), WriteOptions::default())
            .unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at, None);
        assert_eq!(store.get("alpha").unwrap().unwrap().expires_at, None);
    }
}

mod overwrites {
    use super::*;

    #[test]
    fn increment_version_on_each_overwrite() {
        let mut store = Store::with_clock(ManualClock::new(1_000));

        let first = store.set("alpha", b"v1".to_vec()).unwrap();
        let second = store.set("alpha", b"v2".to_vec()).unwrap();
        let third = store.set("alpha", b"v3".to_vec()).unwrap();

        assert_eq!(first.version, 1);
        assert_eq!(second.version, 2);
        assert_eq!(third.version, 3);
    }

    #[test]
    fn replace_value_on_overwrite() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("alpha", b"old".to_vec()).unwrap();

        store.set("alpha", b"new".to_vec()).unwrap();

        let entry = store.get("alpha").unwrap().unwrap();
        assert_eq!(entry.value, b"new".to_vec());
        assert_eq!(entry.version, 2);
    }

    #[test]
    fn keep_len_unchanged_on_overwrite() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("alpha", b"old".to_vec()).unwrap();

        store.set("alpha", b"new".to_vec()).unwrap();

        assert_eq!(store.len(), 1);
    }

    #[test]
    fn restart_version_at_one_after_delete() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("alpha", b"v1".to_vec()).unwrap();
        store.set("alpha", b"v2".to_vec()).unwrap();

        store.delete("alpha").unwrap();
        let meta = store.set("alpha", b"again".to_vec()).unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(store.get("alpha").unwrap().unwrap().version, 1);
    }
}

mod deletes {
    use super::*;

    #[test]
    fn return_true_when_live_key_removed() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("alpha", b"one".to_vec()).unwrap();

        let removed = store.delete("alpha").unwrap();

        assert!(removed);
        assert_eq!(store.get("alpha"), Ok(None));
    }

    #[test]
    fn return_false_for_missing_key() {
        let mut store = Store::with_clock(ManualClock::new(1_000));

        assert_eq!(store.delete("missing"), Ok(false));
    }

    #[test]
    fn return_false_when_deleting_twice() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("alpha", b"one".to_vec()).unwrap();
        store.delete("alpha").unwrap();

        let removed_again = store.delete("alpha").unwrap();

        assert!(!removed_again);
        assert_eq!(store.get("alpha"), Ok(None));
    }

    #[test]
    fn leave_other_keys_intact() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("alpha", b"one".to_vec()).unwrap();
        store.set("beta", b"two".to_vec()).unwrap();

        store.delete("alpha").unwrap();

        assert_eq!(store.get("beta").unwrap().unwrap().value, b"two".to_vec());
        assert_eq!(store.len(), 1);
    }
}

mod counting {
    use super::*;

    #[test]
    fn report_empty_for_new_store() {
        let store = Store::with_clock(ManualClock::new(1_000));

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn count_distinct_live_keys() {
        let mut store = Store::with_clock(ManualClock::new(1_000));

        store.set("a", b"1".to_vec()).unwrap();
        store.set("b", b"2".to_vec()).unwrap();
        store.set("c", b"3".to_vec()).unwrap();

        assert_eq!(store.len(), 3);
        assert!(!store.is_empty());
    }

    #[test]
    fn decrease_count_on_delete() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("a", b"1".to_vec()).unwrap();
        store.set("b", b"2".to_vec()).unwrap();

        store.delete("a").unwrap();

        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());
    }

    #[test]
    fn report_empty_after_deleting_all_keys() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("a", b"1".to_vec()).unwrap();
        store.set("b", b"2".to_vec()).unwrap();

        store.delete("a").unwrap();
        store.delete("b").unwrap();

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn keep_count_after_missing_delete() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("a", b"1".to_vec()).unwrap();

        store.delete("missing").unwrap();

        assert_eq!(store.len(), 1);
    }
}

mod empty_key {
    use super::*;

    #[test]
    fn reject_on_get() {
        let store = Store::with_clock(ManualClock::new(1_000));

        assert_eq!(store.get(""), Err(KvError::EmptyKey));
    }

    #[test]
    fn reject_on_set() {
        let mut store = Store::with_clock(ManualClock::new(1_000));

        assert_eq!(store.set("", b"value".to_vec()), Err(KvError::EmptyKey));
        assert!(store.is_empty());
    }

    #[test]
    fn reject_on_set_with() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        let options = WriteOptions::new().ttl(100).if_absent();

        assert_eq!(
            store.set_with("", b"value".to_vec(), options),
            Err(KvError::EmptyKey)
        );
        assert!(store.is_empty());
    }

    #[test]
    fn reject_on_set_with_before_other_preconditions() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        let options = WriteOptions::new().if_present().expect_version(7);

        assert_eq!(
            store.set_with("", b"value".to_vec(), options),
            Err(KvError::EmptyKey)
        );
    }

    #[test]
    fn reject_on_delete() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("alpha", b"one".to_vec()).unwrap();

        assert_eq!(store.delete(""), Err(KvError::EmptyKey));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn reject_on_delete_if_version() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("alpha", b"one".to_vec()).unwrap();

        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn reject_inside_transaction() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.begin();

        assert_eq!(store.get(""), Err(KvError::EmptyKey));
        assert_eq!(store.set("", b"value".to_vec()), Err(KvError::EmptyKey));
        assert_eq!(store.delete(""), Err(KvError::EmptyKey));
        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));

        assert!(store.is_empty());
    }
}

mod shared_access {
    use super::*;

    #[test]
    fn query_through_shared_reference() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("user:1", b"ann".to_vec()).unwrap();
        store.set("user:2", b"bob".to_vec()).unwrap();
        store.begin();

        let shared: &Store<ManualClock> = &store;

        assert_eq!(
            shared.get("user:1").unwrap().unwrap().value,
            b"ann".to_vec()
        );
        assert_eq!(shared.scan_prefix("user:", None).len(), 2);
        assert_eq!(shared.len(), 2);
        assert!(!shared.is_empty());
        assert_eq!(shared.depth(), 1);
        assert_eq!(shared.clock().now_ms(), 1_000);
    }

    #[test]
    fn control_clock_through_shared_reference() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store
            .set_with("session", b"token".to_vec(), WriteOptions::new().ttl(50))
            .unwrap();

        let shared: &Store<ManualClock> = &store;
        shared.clock().advance(50);

        assert_eq!(shared.get("session"), Ok(None));
        assert!(shared.is_empty());
    }
}
