use p2_kv_store::{Clock, KvError, KvStore, ManualClock, SystemClock, WriteOptions};

fn manual_store() -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(1_000))
}

mod reads_and_writes {
    use super::*;

    #[test]
    fn get_returns_none_for_missing_key() {
        let store = manual_store();

        assert_eq!(store.get("missing").unwrap(), None);
    }

    #[test]
    fn set_creates_key_at_version_one_without_expiry() {
        let mut store = manual_store();

        let meta = store.set("a", "one").unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(meta.expires_at, None);
    }

    #[test]
    fn get_returns_full_entry_after_set() {
        let mut store = manual_store();
        store.set("a", vec![0u8, 255, 7]).unwrap();

        let entry = store.get("a").unwrap().unwrap();

        assert_eq!(entry.key, "a");
        assert_eq!(entry.value, vec![0u8, 255, 7]);
        assert_eq!(entry.version, 1);
        assert_eq!(entry.expires_at, None);
    }

    #[test]
    fn overwrite_increments_version_and_replaces_value() {
        let mut store = manual_store();
        store.set("a", "one").unwrap();

        let second = store.set("a", "two").unwrap();
        let third = store.set("a", "three").unwrap();

        assert_eq!(second.version, 2);
        assert_eq!(third.version, 3);
        let entry = store.get("a").unwrap().unwrap();
        assert_eq!(entry.value, b"three".to_vec());
        assert_eq!(entry.version, 3);
    }

    #[test]
    fn versions_are_tracked_per_key() {
        let mut store = manual_store();
        store.set("a", "1").unwrap();
        store.set("a", "2").unwrap();

        let meta = store.set("b", "1").unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(store.get("a").unwrap().unwrap().version, 2);
    }

    #[test]
    fn set_matches_set_with_default_options() {
        let mut store = manual_store();

        let plain = store.set("a", "x").unwrap();
        let defaulted = store.set_with("b", "x", WriteOptions::default()).unwrap();

        assert_eq!(plain.expires_at, defaulted.expires_at);
        assert_eq!(plain.version, defaulted.version);
    }

    #[test]
    fn empty_value_is_stored() {
        let mut store = manual_store();

        store.set("a", Vec::<u8>::new()).unwrap();

        assert_eq!(store.get("a").unwrap().unwrap().value, Vec::<u8>::new());
    }
}

mod deletes {
    use super::*;

    #[test]
    fn delete_live_key_returns_true_and_removes_it() {
        let mut store = manual_store();
        store.set("a", "one").unwrap();

        let removed = store.delete("a").unwrap();

        assert!(removed);
        assert_eq!(store.get("a").unwrap(), None);
    }

    #[test]
    fn delete_missing_key_returns_false() {
        let mut store = manual_store();

        assert!(!store.delete("missing").unwrap());
    }

    #[test]
    fn delete_twice_returns_false_the_second_time() {
        let mut store = manual_store();
        store.set("a", "one").unwrap();
        store.delete("a").unwrap();

        assert!(!store.delete("a").unwrap());
    }

    #[test]
    fn recreating_deleted_key_restarts_at_version_one() {
        let mut store = manual_store();
        store.set("a", "one").unwrap();
        store.set("a", "two").unwrap();
        store.delete("a").unwrap();

        let meta = store.set("a", "three").unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn delete_leaves_other_keys_alone() {
        let mut store = manual_store();
        store.set("a", "one").unwrap();
        store.set("b", "two").unwrap();

        store.delete("a").unwrap();

        assert_eq!(store.get("b").unwrap().unwrap().value, b"two".to_vec());
    }
}

mod counts {
    use super::*;

    #[test]
    fn new_store_is_empty() {
        let store = manual_store();

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn default_system_clock_store_is_empty() {
        let store = KvStore::new();

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn len_counts_distinct_keys() {
        let mut store = manual_store();

        store.set("a", "1").unwrap();
        store.set("b", "2").unwrap();
        store.set("a", "3").unwrap();

        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());
    }

    #[test]
    fn len_drops_after_delete_and_store_becomes_empty() {
        let mut store = manual_store();
        store.set("a", "1").unwrap();
        store.set("b", "2").unwrap();

        store.delete("a").unwrap();
        assert_eq!(store.len(), 1);

        store.delete("b").unwrap();
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }
}

mod empty_key {
    use super::*;

    #[test]
    fn get_rejects_empty_key() {
        let store = manual_store();

        assert_eq!(store.get(""), Err(KvError::EmptyKey));
    }

    #[test]
    fn set_rejects_empty_key_and_stores_nothing() {
        let mut store = manual_store();

        assert_eq!(store.set("", "x"), Err(KvError::EmptyKey));

        assert!(store.is_empty());
    }

    #[test]
    fn set_with_rejects_empty_key_before_other_preconditions() {
        let mut store = manual_store();
        let options = WriteOptions::default()
            .ttl_ms(10)
            .only_if_absent()
            .only_if_present()
            .expected_version(7);

        assert_eq!(store.set_with("", "x", options), Err(KvError::EmptyKey));

        assert!(store.is_empty());
    }

    #[test]
    fn delete_rejects_empty_key() {
        let mut store = manual_store();

        assert_eq!(store.delete(""), Err(KvError::EmptyKey));
    }

    #[test]
    fn delete_if_version_rejects_empty_key() {
        let mut store = manual_store();

        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
    }
}

mod system_clock {
    use super::*;

    // 2020-01-01T00:00:00Z in Unix epoch milliseconds.
    const JAN_2020_MS: u64 = 1_577_836_800_000;

    #[test]
    fn now_is_after_2020() {
        assert!(SystemClock.now_ms() > JAN_2020_MS);
    }

    #[test]
    fn now_does_not_go_backwards_between_reads() {
        let clock = SystemClock;

        let first = clock.now_ms();
        let second = clock.now_ms();

        assert!(second >= first);
    }

    #[test]
    fn default_store_uses_system_time() {
        let store = KvStore::new();

        assert!(store.clock().now_ms() > JAN_2020_MS);
    }
}

mod manual_clock {
    use super::*;

    #[test]
    fn new_starts_at_given_time() {
        assert_eq!(ManualClock::new(42).now_ms(), 42);
    }

    #[test]
    fn default_starts_at_zero() {
        assert_eq!(ManualClock::default().now_ms(), 0);
    }

    #[test]
    fn advance_adds_to_current_time() {
        let clock = ManualClock::new(100);

        clock.advance(50);
        clock.advance(25);

        assert_eq!(clock.now_ms(), 175);
    }

    #[test]
    fn advance_saturates_at_u64_max() {
        let clock = ManualClock::new(u64::MAX - 5);

        clock.advance(10);
        assert_eq!(clock.now_ms(), u64::MAX);

        clock.advance(1);
        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn set_jumps_to_given_time_in_either_direction() {
        let clock = ManualClock::new(500);

        clock.set(9_000);
        assert_eq!(clock.now_ms(), 9_000);

        clock.set(10);
        assert_eq!(clock.now_ms(), 10);
    }

    #[test]
    fn clones_share_the_same_time() {
        let clock = ManualClock::new(0);
        let other = clock.clone();

        other.advance(30);

        assert_eq!(clock.now_ms(), 30);
    }

    #[test]
    fn store_clock_is_controllable_through_shared_reference() {
        let store = manual_store();
        let shared: &KvStore<ManualClock> = &store;

        shared.clock().advance(500);
        assert_eq!(shared.clock().now_ms(), 1_500);

        shared.clock().set(7);
        assert_eq!(shared.clock().now_ms(), 7);
    }

    #[test]
    fn store_clock_drives_expiry() {
        let mut store = manual_store();
        store
            .set_with("a", "x", WriteOptions::default().ttl_ms(100))
            .unwrap();

        store.clock().advance(99);
        assert!(store.get("a").unwrap().is_some());

        store.clock().advance(1);
        assert_eq!(store.get("a").unwrap(), None);
    }

    #[test]
    fn outside_clone_drives_store_time() {
        let clock = ManualClock::new(0);
        let mut store = KvStore::with_clock(clock.clone());
        store
            .set_with("a", "x", WriteOptions::default().ttl_ms(10))
            .unwrap();

        clock.set(10);

        assert_eq!(store.clock().now_ms(), 10);
        assert_eq!(store.get("a").unwrap(), None);
    }
}

mod error_display {
    use super::*;
    use std::error::Error;

    #[test]
    fn empty_key_message_mentions_empty_key() {
        let text = KvError::EmptyKey.to_string().to_lowercase();

        assert!(text.contains("key"));
        assert!(text.contains("empty"));
    }

    #[test]
    fn no_active_transaction_message_mentions_transaction() {
        let text = KvError::NoActiveTransaction.to_string().to_lowercase();

        assert!(text.contains("transaction"));
    }

    #[test]
    fn version_mismatch_message_includes_key_expected_and_actual() {
        let error = KvError::VersionMismatch {
            key: "user:1".to_owned(),
            expected: 3,
            actual: Some(5),
        };

        let text = error.to_string();

        assert!(text.contains("user:1"));
        assert!(text.contains('3'));
        assert!(text.contains('5'));
        assert!(text.to_lowercase().contains("version"));
    }

    #[test]
    fn version_mismatch_message_for_absent_key_says_absent() {
        let error = KvError::VersionMismatch {
            key: "user:1".to_owned(),
            expected: 3,
            actual: None,
        };

        let text = error.to_string();

        assert!(text.contains("user:1"));
        assert!(text.contains('3'));
        assert!(text.to_lowercase().contains("absent"));
    }

    #[test]
    fn key_already_exists_message_includes_key() {
        let error = KvError::KeyAlreadyExists {
            key: "user:1".to_owned(),
        };

        let text = error.to_string();

        assert!(text.contains("user:1"));
        assert!(text.to_lowercase().contains("exists"));
    }

    #[test]
    fn key_not_found_message_includes_key() {
        let error = KvError::KeyNotFound {
            key: "user:1".to_owned(),
        };

        let text = error.to_string();

        assert!(text.contains("user:1"));
        assert!(text.to_lowercase().contains("not found"));
    }

    #[test]
    fn errors_returned_by_store_format_with_their_details() {
        let mut store = manual_store();
        store.set("a", "x").unwrap();

        let mismatch = store.delete_if_version("a", 9).unwrap_err();
        let exists = store
            .set_with("a", "y", WriteOptions::default().only_if_absent())
            .unwrap_err();
        let missing = store
            .set_with("b", "y", WriteOptions::default().only_if_present())
            .unwrap_err();

        assert_eq!(
            mismatch,
            KvError::VersionMismatch {
                key: "a".to_owned(),
                expected: 9,
                actual: Some(1),
            }
        );
        assert!(mismatch.to_string().contains("'a'"));
        assert!(mismatch.to_string().contains('9'));
        assert!(mismatch.to_string().contains('1'));
        assert!(exists.to_string().contains("'a'"));
        assert!(missing.to_string().contains("'b'"));
    }

    #[test]
    fn every_variant_works_as_std_error() {
        let errors = vec![
            KvError::EmptyKey,
            KvError::NoActiveTransaction,
            KvError::VersionMismatch {
                key: "k".to_owned(),
                expected: 1,
                actual: Some(2),
            },
            KvError::KeyAlreadyExists {
                key: "k".to_owned(),
            },
            KvError::KeyNotFound {
                key: "k".to_owned(),
            },
        ];

        for error in errors {
            let boxed: Box<dyn Error> = Box::new(error);

            assert!(!boxed.to_string().is_empty());
            assert!(boxed.source().is_none());
        }
    }
}
