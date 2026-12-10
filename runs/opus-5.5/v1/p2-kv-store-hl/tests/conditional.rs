//! Conditional writes through `set_with` and conditional deletes through
//! `delete_if_version`, on absent, live and expired keys.

use p2_kv_store::{EntryMeta, KvError, ManualClock, Store, WriteOptions};

mod if_absent {
    use super::*;

    #[test]
    fn creates_absent_key_with_version_one() {
        let mut store = Store::with_clock(ManualClock::new(0));

        let meta = store
            .set_with("k", "v", WriteOptions::new().if_absent())
            .unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: None
            }
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v");
    }

    #[test]
    fn rejects_live_key_without_changing_it() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "old").unwrap();
        let before = store.get("k").unwrap();

        let result = store.set_with("k", "new", WriteOptions::new().if_absent());

        assert_eq!(
            result,
            Err(KvError::KeyAlreadyExists {
                key: "k".to_string()
            })
        );
        assert_eq!(store.get("k").unwrap(), before);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn treats_expired_key_as_absent() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();
        store
            .set_with("k", "v2", WriteOptions::new().ttl(10))
            .unwrap();
        store.clock().advance(10);

        let meta = store
            .set_with("k", "v3", WriteOptions::new().if_absent())
            .unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v3");
    }
}

mod if_present {
    use super::*;

    #[test]
    fn rejects_absent_key_without_creating_it() {
        let mut store = Store::with_clock(ManualClock::new(0));

        let result = store.set_with("k", "v", WriteOptions::new().if_present());

        assert_eq!(
            result,
            Err(KvError::KeyNotFound {
                key: "k".to_string()
            })
        );
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn overwrites_live_key_and_increments_version() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "old").unwrap();

        let meta = store
            .set_with("k", "new", WriteOptions::new().if_present())
            .unwrap();

        assert_eq!(meta.version, 2);
        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"new");
        assert_eq!(entry.version, 2);
    }

    #[test]
    fn rejects_expired_key_without_reviving_it() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("k", "old", WriteOptions::new().ttl(10))
            .unwrap();
        let before = store.get("k").unwrap();
        store.clock().advance(10);

        let result = store.set_with("k", "new", WriteOptions::new().if_present());

        assert_eq!(
            result,
            Err(KvError::KeyNotFound {
                key: "k".to_string()
            })
        );
        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());

        store.clock().set(0);

        assert_eq!(store.get("k").unwrap(), before);
    }
}

mod expect_version {
    use super::*;

    #[test]
    fn rejects_absent_key_with_no_actual_version() {
        let mut store = Store::with_clock(ManualClock::new(0));

        let result = store.set_with("k", "v", WriteOptions::new().expect_version(1));

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None
            })
        );
        assert!(store.is_empty());
    }

    #[test]
    fn overwrites_live_key_on_matching_version() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();

        let meta = store
            .set_with("k", "v3", WriteOptions::new().expect_version(2))
            .unwrap();

        assert_eq!(meta.version, 3);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v3");
    }

    #[test]
    fn rejects_live_key_on_mismatched_version() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();
        let before = store.get("k").unwrap();

        let result = store.set_with("k", "v3", WriteOptions::new().expect_version(1));

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: Some(2)
            })
        );
        assert_eq!(store.get("k").unwrap(), before);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn rejects_expired_key_even_with_its_former_version() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("k", "v1", WriteOptions::new().ttl(10))
            .unwrap();
        let before = store.get("k").unwrap();
        store.clock().advance(10);

        let result = store.set_with("k", "v2", WriteOptions::new().expect_version(1));

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None
            })
        );
        assert!(store.is_empty());

        store.clock().set(0);

        assert_eq!(store.get("k").unwrap(), before);
    }

    #[test]
    fn rejects_version_zero_for_absent_key() {
        let mut store = Store::with_clock(ManualClock::new(0));

        let result = store.set_with("k", "v", WriteOptions::new().expect_version(0));

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 0,
                actual: None
            })
        );
        assert!(store.is_empty());
    }
}

mod combined_preconditions {
    use super::*;

    #[test]
    fn overwrites_live_key_with_if_present_and_matching_version() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();

        let options = WriteOptions::new().if_present().expect_version(1);
        let meta = store.set_with("k", "v2", options).unwrap();

        assert_eq!(meta.version, 2);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v2");
    }

    #[test]
    fn rejects_absent_key_with_if_absent_and_version() {
        let mut store = Store::with_clock(ManualClock::new(0));

        let options = WriteOptions::new().if_absent().expect_version(1);
        let result = store.set_with("k", "v", options);

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None
            })
        );
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_expired_key_with_if_present_and_version_as_not_found() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("k", "v1", WriteOptions::new().ttl(10))
            .unwrap();
        store.clock().advance(10);

        let options = WriteOptions::new().if_present().expect_version(1);
        let result = store.set_with("k", "v2", options);

        assert_eq!(
            result,
            Err(KvError::KeyNotFound {
                key: "k".to_string()
            })
        );
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_live_key_with_if_absent_and_matching_version() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();

        let options = WriteOptions::new().if_absent().expect_version(1);
        let result = store.set_with("k", "v2", options);

        assert_eq!(
            result,
            Err(KvError::KeyAlreadyExists {
                key: "k".to_string()
            })
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");
    }
}

mod precedence {
    use super::*;

    #[test]
    fn reports_empty_key_before_every_precondition() {
        let mut store = Store::with_clock(ManualClock::new(0));

        let options = WriteOptions::new()
            .ttl(10)
            .if_absent()
            .if_present()
            .expect_version(7);
        let result = store.set_with("", "v", options);

        assert_eq!(result, Err(KvError::EmptyKey));
        assert!(store.is_empty());
    }

    #[test]
    fn reports_already_exists_before_not_found_and_version_on_live_key() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();

        let options = WriteOptions::new()
            .if_absent()
            .if_present()
            .expect_version(9);
        let result = store.set_with("k", "v2", options);

        assert_eq!(
            result,
            Err(KvError::KeyAlreadyExists {
                key: "k".to_string()
            })
        );
    }

    #[test]
    fn reports_not_found_before_version_on_absent_key() {
        let mut store = Store::with_clock(ManualClock::new(0));

        let options = WriteOptions::new()
            .if_absent()
            .if_present()
            .expect_version(1);
        let result = store.set_with("k", "v", options);

        assert_eq!(
            result,
            Err(KvError::KeyNotFound {
                key: "k".to_string()
            })
        );
    }

    #[test]
    fn reports_not_found_before_version_on_expired_key() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("k", "v1", WriteOptions::new().ttl(10))
            .unwrap();
        store.clock().advance(10);

        let options = WriteOptions::new()
            .if_absent()
            .if_present()
            .expect_version(1);
        let result = store.set_with("k", "v2", options);

        assert_eq!(
            result,
            Err(KvError::KeyNotFound {
                key: "k".to_string()
            })
        );
    }

    #[test]
    fn reports_version_mismatch_when_presence_check_passes() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();

        let options = WriteOptions::new().if_present().expect_version(5);
        let result = store.set_with("k", "v2", options);

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 5,
                actual: Some(1)
            })
        );
    }
}

mod failed_write_state {
    use super::*;

    #[test]
    fn keeps_value_version_expiry_and_len_after_every_failure() {
        let mut store = Store::with_clock(ManualClock::new(100));
        store.set("other", "x").unwrap();
        store
            .set_with("k", "v1", WriteOptions::new().ttl(1_000))
            .unwrap();
        store
            .set_with("k", "v2", WriteOptions::new().ttl(1_000))
            .unwrap();
        let before = store.get("k").unwrap().unwrap();
        let scan_before = store.scan_prefix("", None);
        assert_eq!(before.version, 2);
        assert_eq!(before.expires_at, Some(1_100));

        let failures = [
            WriteOptions::new().ttl(5).if_absent(),
            WriteOptions::new().ttl(5).expect_version(1),
            WriteOptions::new().ttl(5).expect_version(3),
            WriteOptions::new().ttl(5).if_present().expect_version(1),
        ];
        for options in failures {
            assert!(store.set_with("k", "changed", options).is_err());
        }

        assert_eq!(store.get("k").unwrap().unwrap(), before);
        assert_eq!(store.scan_prefix("", None), scan_before);
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn creates_nothing_after_failures_on_absent_key() {
        let mut store = Store::with_clock(ManualClock::new(0));

        let failures = [
            WriteOptions::new().ttl(5).if_present(),
            WriteOptions::new().ttl(5).expect_version(1),
            WriteOptions::new().ttl(5).if_absent().expect_version(1),
        ];
        for options in failures {
            assert!(store.set_with("k", "v", options).is_err());
        }

        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());

        let meta = store.set("k", "v").unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn keeps_transaction_and_store_unchanged_after_failure_in_transaction() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();
        store.begin();

        let result = store.set_with("k", "v2", WriteOptions::new().expect_version(4));

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 4,
                actual: Some(1)
            })
        );

        store.commit().unwrap();

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"v1");
        assert_eq!(entry.version, 1);
        assert_eq!(entry.expires_at, None);
    }
}

mod conditional_write_with_ttl {
    use super::*;

    #[test]
    fn sets_expiry_on_if_absent_create() {
        let mut store = Store::with_clock(ManualClock::new(1_000));

        let options = WriteOptions::new().if_absent().ttl(50);
        let meta = store.set_with("k", "v", options).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: Some(1_050)
            }
        );

        store.clock().set(1_050);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn replaces_expiry_on_if_present_overwrite() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store
            .set_with("k", "v1", WriteOptions::new().ttl(10))
            .unwrap();
        store.clock().advance(5);

        let options = WriteOptions::new().if_present().ttl(100);
        let meta = store.set_with("k", "v2", options).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 2,
                expires_at: Some(1_105)
            }
        );

        store.clock().set(1_010);

        assert!(store.get("k").unwrap().is_some());
    }

    #[test]
    fn sets_expiry_on_matching_version_overwrite() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("k", "v1").unwrap();

        let options = WriteOptions::new().expect_version(1).ttl(20);
        let meta = store.set_with("k", "v2", options).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 2,
                expires_at: Some(1_020)
            }
        );
        assert_eq!(store.get("k").unwrap().unwrap().expires_at, Some(1_020));
    }

    #[test]
    fn recreates_expired_key_with_if_absent_and_new_ttl() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("k", "v1", WriteOptions::new().ttl(10))
            .unwrap();
        store.clock().set(10);

        let options = WriteOptions::new().if_absent().ttl(10);
        let meta = store.set_with("k", "v2", options).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: Some(20)
            }
        );
    }
}

mod delete_if_version {
    use super::*;

    #[test]
    fn deletes_key_on_matching_version() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();
        store.set("other", "x").unwrap();

        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 1);

        let meta = store.set("k", "v3").unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn rejects_mismatched_version_without_deleting() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v1").unwrap();
        store.set("k", "v2").unwrap();
        store.set("k", "v3").unwrap();
        let before = store.get("k").unwrap();

        let result = store.delete_if_version("k", 2);

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 2,
                actual: Some(3)
            })
        );
        assert_eq!(store.get("k").unwrap(), before);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn rejects_absent_key_with_no_actual_version() {
        let mut store = Store::with_clock(ManualClock::new(0));

        let result = store.delete_if_version("missing", 1);

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "missing".to_string(),
                expected: 1,
                actual: None
            })
        );
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_expired_key_with_no_actual_version() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store
            .set_with("k", "v", WriteOptions::new().ttl(10))
            .unwrap();
        store.clock().advance(10);

        let result = store.delete_if_version("k", 1);

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None
            })
        );
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_empty_key() {
        let mut store = Store::with_clock(ManualClock::new(0));

        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
    }

    #[test]
    fn rejects_key_deleted_in_transaction() {
        let mut store = Store::with_clock(ManualClock::new(0));
        store.set("k", "v").unwrap();
        store.begin();
        store.delete("k").unwrap();

        let result = store.delete_if_version("k", 1);

        assert_eq!(
            result,
            Err(KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: None
            })
        );

        store.rollback().unwrap();

        assert_eq!(store.delete_if_version("k", 1), Ok(true));
    }
}
