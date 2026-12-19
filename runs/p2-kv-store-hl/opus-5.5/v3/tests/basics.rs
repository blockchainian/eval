use p2_kv_store::{
    Clock, Entry, EntryMeta, KvError, KvStore, ManualClock, SystemClock, WriteOptions,
};
use std::time::{SystemTime, UNIX_EPOCH};

const START_MS: u64 = 1_000;

fn create_store() -> (KvStore<ManualClock>, ManualClock) {
    let clock = ManualClock::new(START_MS);
    let store = KvStore::with_clock(clock.clone());

    (store, clock)
}

fn read_system_ms() -> u64 {
    let elapsed = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("system time is after the Unix epoch");

    u64::try_from(elapsed.as_millis()).expect("milliseconds fit in u64")
}

mod reads_and_writes {
    use super::*;

    #[test]
    fn get_returns_full_entry_after_set() {
        let (mut store, _clock) = create_store();

        store.set("alpha", b"one".to_vec()).unwrap();

        let entry = store.get("alpha").unwrap();
        assert_eq!(
            entry,
            Some(Entry {
                key: "alpha".to_owned(),
                value: b"one".to_vec(),
                version: 1,
                expires_at: None,
            })
        );
    }

    #[test]
    fn get_returns_none_for_missing_key() {
        let (store, _clock) = create_store();

        assert_eq!(store.get("missing"), Ok(None));
    }

    #[test]
    fn set_accepts_arbitrary_bytes() {
        let (mut store, _clock) = create_store();
        let bytes = vec![0u8, 255, 10, 0, 128];

        store.set("binary", bytes.clone()).unwrap();

        assert_eq!(store.get("binary").unwrap().unwrap().value, bytes);
    }

    #[test]
    fn set_returns_meta_with_version_one_and_no_expiry() {
        let (mut store, _clock) = create_store();

        let meta = store.set("alpha", "one").unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: None,
            }
        );
    }

    #[test]
    fn set_meta_matches_stored_entry() {
        let (mut store, _clock) = create_store();

        let meta = store.set("alpha", "one").unwrap();

        assert_eq!(store.get("alpha").unwrap().unwrap().meta(), meta);
    }

    #[test]
    fn overwrite_increments_version_and_replaces_value() {
        let (mut store, _clock) = create_store();
        store.set("alpha", "one").unwrap();

        let second = store.set("alpha", "two").unwrap();
        let third = store.set("alpha", "three").unwrap();

        assert_eq!(second.version, 2);
        assert_eq!(third.version, 3);

        let entry = store.get("alpha").unwrap().unwrap();
        assert_eq!(entry.value, b"three".to_vec());
        assert_eq!(entry.version, 3);
    }

    #[test]
    fn versions_are_tracked_per_key() {
        let (mut store, _clock) = create_store();

        store.set("alpha", "one").unwrap();
        store.set("alpha", "two").unwrap();
        let beta = store.set("beta", "one").unwrap();

        assert_eq!(beta.version, 1);
        assert_eq!(store.get("alpha").unwrap().unwrap().version, 2);
    }

    #[test]
    fn default_write_has_no_ttl() {
        let (mut store, clock) = create_store();

        let meta = store.set("alpha", "one").unwrap();
        clock.advance(u64::MAX);

        assert_eq!(meta.expires_at, None);
        assert!(store.get("alpha").unwrap().is_some());
    }

    #[test]
    fn set_with_default_options_matches_set() {
        let (mut store, _clock) = create_store();

        let meta = store
            .set_with("alpha", "one", WriteOptions::default())
            .unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: None,
            }
        );
    }

    #[test]
    fn overwrite_without_ttl_clears_previous_ttl() {
        let (mut store, _clock) = create_store();
        store
            .set_with("alpha", "one", WriteOptions::default().ttl(50))
            .unwrap();

        let meta = store.set("alpha", "two").unwrap();

        assert_eq!(meta.expires_at, None);
        assert_eq!(store.get("alpha").unwrap().unwrap().expires_at, None);
    }

    #[test]
    fn delete_existing_key_returns_true_and_hides_it() {
        let (mut store, _clock) = create_store();
        store.set("alpha", "one").unwrap();

        let deleted = store.delete("alpha").unwrap();

        assert!(deleted);
        assert_eq!(store.get("alpha"), Ok(None));
    }

    #[test]
    fn delete_missing_key_returns_false() {
        let (mut store, _clock) = create_store();

        assert_eq!(store.delete("missing"), Ok(false));
    }

    #[test]
    fn delete_twice_returns_false_the_second_time() {
        let (mut store, _clock) = create_store();
        store.set("alpha", "one").unwrap();

        assert_eq!(store.delete("alpha"), Ok(true));
        assert_eq!(store.delete("alpha"), Ok(false));
    }

    #[test]
    fn recreate_after_delete_resets_version_to_one() {
        let (mut store, _clock) = create_store();
        store.set("alpha", "one").unwrap();
        store.set("alpha", "two").unwrap();
        store.delete("alpha").unwrap();

        let meta = store.set("alpha", "three").unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(store.get("alpha").unwrap().unwrap().version, 1);
    }

    #[test]
    fn new_store_is_empty() {
        let (store, _clock) = create_store();

        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn len_and_is_empty_track_writes_and_deletes() {
        let (mut store, _clock) = create_store();

        store.set("alpha", "one").unwrap();
        store.set("beta", "one").unwrap();
        assert_eq!(store.len(), 2);
        assert!(!store.is_empty());

        store.set("alpha", "two").unwrap();
        assert_eq!(store.len(), 2);

        store.delete("alpha").unwrap();
        assert_eq!(store.len(), 1);
        assert!(!store.is_empty());

        store.delete("beta").unwrap();
        assert_eq!(store.len(), 0);
        assert!(store.is_empty());
    }

    #[test]
    fn default_store_uses_system_clock_and_starts_empty() {
        let store: KvStore = KvStore::default();

        assert!(store.is_empty());
        assert_eq!(store.depth(), 0);
    }
}

mod empty_keys {
    use super::*;

    fn create_seeded_store() -> KvStore<ManualClock> {
        let (mut store, _clock) = create_store();
        store.set("alpha", "one").unwrap();

        store
    }

    fn assert_unchanged(store: &KvStore<ManualClock>) {
        assert_eq!(store.len(), 1);

        let entry = store.get("alpha").unwrap().unwrap();
        assert_eq!(entry.value, b"one".to_vec());
        assert_eq!(entry.version, 1);
    }

    #[test]
    fn get_rejects_empty_key() {
        let store = create_seeded_store();

        assert_eq!(store.get(""), Err(KvError::EmptyKey));
        assert_unchanged(&store);
    }

    #[test]
    fn set_rejects_empty_key() {
        let mut store = create_seeded_store();

        assert_eq!(store.set("", "value"), Err(KvError::EmptyKey));
        assert_unchanged(&store);
    }

    #[test]
    fn set_with_rejects_empty_key_for_any_options() {
        let mut store = create_seeded_store();
        let all_options = [
            WriteOptions::default(),
            WriteOptions::default().ttl(10),
            WriteOptions::default().if_absent(),
            WriteOptions::default().if_present(),
            WriteOptions::default().if_version(1),
        ];

        for options in all_options {
            assert_eq!(store.set_with("", "value", options), Err(KvError::EmptyKey));
        }

        assert_unchanged(&store);
    }

    #[test]
    fn delete_rejects_empty_key() {
        let mut store = create_seeded_store();

        assert_eq!(store.delete(""), Err(KvError::EmptyKey));
        assert_unchanged(&store);
    }

    #[test]
    fn delete_if_version_rejects_empty_key() {
        let mut store = create_seeded_store();

        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
        assert_unchanged(&store);
    }

    #[test]
    fn rejected_empty_key_does_not_affect_later_writes() {
        let mut store = create_seeded_store();

        store.set("", "value").unwrap_err();
        let meta = store.set("alpha", "two").unwrap();

        assert_eq!(meta.version, 2);
    }

    #[test]
    fn scan_with_empty_prefix_returns_all_live_keys() {
        let mut store = create_seeded_store();
        store.set("beta", "one").unwrap();

        let keys: Vec<String> = store
            .scan("", None)
            .into_iter()
            .map(|entry| entry.key)
            .collect();

        assert_eq!(keys, vec!["alpha".to_owned(), "beta".to_owned()]);
    }

    #[test]
    fn scan_with_empty_prefix_on_empty_store_returns_nothing() {
        let (store, _clock) = create_store();

        assert!(store.scan("", None).is_empty());
    }
}

mod clock {
    use super::*;

    #[test]
    fn system_clock_reads_current_epoch_ms() {
        let before = read_system_ms();

        let now = SystemClock.now_ms();

        let after = read_system_ms();
        assert!(
            before <= now && now <= after,
            "{before} <= {now} <= {after}"
        );
    }

    #[test]
    fn default_store_now_reads_system_time() {
        let store = KvStore::new();
        let before = read_system_ms();

        let now = store.now();

        let after = read_system_ms();
        assert!(
            before <= now && now <= after,
            "{before} <= {now} <= {after}"
        );
    }

    #[test]
    fn manual_clock_starts_at_given_time() {
        let clock = ManualClock::new(42);

        assert_eq!(clock.now_ms(), 42);
    }

    #[test]
    fn manual_clock_default_starts_at_zero() {
        let clock = ManualClock::default();

        assert_eq!(clock.now_ms(), 0);
    }

    #[test]
    fn manual_clock_advance_adds_delta() {
        let clock = ManualClock::new(100);

        clock.advance(25);
        clock.advance(5);

        assert_eq!(clock.now_ms(), 130);
    }

    #[test]
    fn manual_clock_set_overrides_time_in_both_directions() {
        let clock = ManualClock::new(100);

        clock.set(500);
        assert_eq!(clock.now_ms(), 500);

        clock.set(10);
        assert_eq!(clock.now_ms(), 10);
    }

    #[test]
    fn manual_clock_advance_saturates_at_max() {
        let clock = ManualClock::new(u64::MAX - 5);

        clock.advance(10);
        assert_eq!(clock.now_ms(), u64::MAX);

        clock.advance(u64::MAX);
        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn manual_clock_clones_share_time() {
        let clock = ManualClock::new(0);
        let other = clock.clone();

        clock.advance(7);
        assert_eq!(other.now_ms(), 7);

        other.set(99);
        assert_eq!(clock.now_ms(), 99);
    }

    #[test]
    fn store_now_follows_external_clock_handle() {
        let (store, clock) = create_store();

        clock.advance(250);

        assert_eq!(store.now(), START_MS + 250);
    }

    #[test]
    fn store_clock_can_advance_time_through_shared_reference() {
        let (mut store, _clock) = create_store();
        store
            .set_with("alpha", "one", WriteOptions::default().ttl(100))
            .unwrap();
        let shared: &KvStore<ManualClock> = &store;

        shared.clock().advance(100);

        assert_eq!(shared.now(), START_MS + 100);
        assert_eq!(shared.get("alpha"), Ok(None));
    }

    #[test]
    fn store_clock_can_set_time_through_shared_reference() {
        let (store, _clock) = create_store();
        let shared: &KvStore<ManualClock> = &store;

        shared.clock().set(5_000);

        assert_eq!(shared.now(), 5_000);
        assert_eq!(shared.clock().now_ms(), 5_000);
    }

    #[test]
    fn query_methods_work_on_shared_reference() {
        let (mut store, _clock) = create_store();
        store.set("alpha", "one").unwrap();
        let shared: &KvStore<ManualClock> = &store;

        assert!(shared.get("alpha").unwrap().is_some());
        assert_eq!(shared.scan("al", None).len(), 1);
        assert_eq!(shared.len(), 1);
        assert!(!shared.is_empty());
        assert_eq!(shared.depth(), 0);
        assert_eq!(shared.now(), START_MS);
        assert_eq!(shared.clock().now_ms(), START_MS);
    }
}

mod errors {
    use super::*;

    fn assert_display_contains(error: &KvError, fragments: &[&str]) {
        let text = error.to_string();

        for fragment in fragments {
            assert!(
                text.contains(fragment),
                "{text:?} does not contain {fragment:?}"
            );
        }
    }

    #[test]
    fn empty_key_display() {
        assert_display_contains(&KvError::EmptyKey, &["key must not be empty"]);
    }

    #[test]
    fn no_active_transaction_display() {
        assert_display_contains(&KvError::NoActiveTransaction, &["no active transaction"]);
    }

    #[test]
    fn version_mismatch_display_includes_key_and_both_versions() {
        let error = KvError::VersionMismatch {
            key: "alpha".to_owned(),
            expected: 3,
            actual: Some(7),
        };

        assert_display_contains(
            &error,
            &["version mismatch", "'alpha'", "expected 3", "actual 7"],
        );
    }

    #[test]
    fn version_mismatch_display_reports_absent_key() {
        let error = KvError::VersionMismatch {
            key: "alpha".to_owned(),
            expected: 3,
            actual: None,
        };

        assert_display_contains(
            &error,
            &["version mismatch", "'alpha'", "expected 3", "absent"],
        );
    }

    #[test]
    fn key_already_exists_display_includes_key() {
        let error = KvError::KeyAlreadyExists {
            key: "alpha".to_owned(),
        };

        assert_display_contains(&error, &["'alpha'", "already exists"]);
    }

    #[test]
    fn key_not_found_display_includes_key() {
        let error = KvError::KeyNotFound {
            key: "alpha".to_owned(),
        };

        assert_display_contains(&error, &["'alpha'", "not found"]);
    }

    #[test]
    fn kv_error_implements_std_error() {
        let error: Box<dyn std::error::Error> = Box::new(KvError::EmptyKey);

        assert_eq!(error.to_string(), "key must not be empty");
        assert!(error.source().is_none());
    }

    #[test]
    fn store_errors_carry_operation_details() {
        let (mut store, _clock) = create_store();
        store.set("alpha", "one").unwrap();

        let mismatch = store.delete_if_version("alpha", 9).unwrap_err();
        let absent = store.delete_if_version("missing", 1).unwrap_err();

        assert_eq!(
            mismatch,
            KvError::VersionMismatch {
                key: "alpha".to_owned(),
                expected: 9,
                actual: Some(1),
            }
        );
        assert_eq!(
            absent,
            KvError::VersionMismatch {
                key: "missing".to_owned(),
                expected: 1,
                actual: None,
            }
        );
    }
}
