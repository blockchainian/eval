use p2_kv_store::{Entry, EntryMeta, KvError, KvStore, ManualClock, WriteOptions};

const START_MS: u64 = 1_000;
const TTL_MS: u64 = 100;

fn new_store() -> KvStore<ManualClock> {
    KvStore::with_clock(ManualClock::new(START_MS))
}

/// A store with no entry for `k`.
fn absent_store() -> KvStore<ManualClock> {
    let mut store = new_store();
    store.set("other", "o").unwrap();
    store
}

/// A store where `k` is live at version 2 with an expiry in the future.
fn live_store() -> KvStore<ManualClock> {
    let mut store = absent_store();
    store.set("k", "v1").unwrap();
    store
        .set_with("k", "v2", WriteOptions::default().ttl_ms(TTL_MS))
        .unwrap();
    store
}

/// A store where `k` was written at version 2 and has since expired.
fn expired_store() -> KvStore<ManualClock> {
    let store = live_store();
    store.clock().advance(TTL_MS);
    store
}

fn opts() -> WriteOptions {
    WriteOptions::default()
}

fn snapshot(store: &KvStore<ManualClock>) -> (Option<Entry>, Vec<Entry>, usize) {
    (
        store.get("k").unwrap(),
        store.scan_prefix("", None),
        store.len(),
    )
}

fn already_exists() -> KvError {
    KvError::KeyAlreadyExists {
        key: "k".to_owned(),
    }
}

fn not_found() -> KvError {
    KvError::KeyNotFound {
        key: "k".to_owned(),
    }
}

fn mismatch(expected: u64, actual: Option<u64>) -> KvError {
    KvError::VersionMismatch {
        key: "k".to_owned(),
        expected,
        actual,
    }
}

/// Runs a write expected to fail and checks it left the store unchanged.
fn assert_write_fails(store: &mut KvStore<ManualClock>, options: WriteOptions, expected: KvError) {
    let before = snapshot(store);

    let err = store.set_with("k", "new", options).unwrap_err();

    assert_eq!(err, expected);
    assert_eq!(snapshot(store), before);
}

mod only_if_absent {
    use super::*;

    #[test]
    fn succeeds_on_absent_key() {
        let mut store = absent_store();

        let meta = store.set_with("k", "new", opts().only_if_absent()).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: None
            }
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"new".to_vec());
    }

    #[test]
    fn fails_on_live_key() {
        let mut store = live_store();

        assert_write_fails(&mut store, opts().only_if_absent(), already_exists());
    }

    #[test]
    fn succeeds_on_expired_key_with_version_one() {
        let mut store = expired_store();

        let meta = store.set_with("k", "new", opts().only_if_absent()).unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(store.get("k").unwrap().unwrap().value, b"new".to_vec());
    }
}

mod only_if_present {
    use super::*;

    #[test]
    fn fails_on_absent_key() {
        let mut store = absent_store();

        assert_write_fails(&mut store, opts().only_if_present(), not_found());
    }

    #[test]
    fn succeeds_on_live_key_and_increments_version() {
        let mut store = live_store();

        let meta = store
            .set_with("k", "new", opts().only_if_present())
            .unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 3,
                expires_at: None
            }
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"new".to_vec());
    }

    #[test]
    fn fails_on_expired_key() {
        let mut store = expired_store();

        assert_write_fails(&mut store, opts().only_if_present(), not_found());
    }
}

mod expected_version {
    use super::*;

    #[test]
    fn fails_on_absent_key_with_no_actual_version() {
        let mut store = absent_store();

        assert_write_fails(&mut store, opts().expected_version(1), mismatch(1, None));
    }

    #[test]
    fn succeeds_on_live_key_with_matching_version() {
        let mut store = live_store();

        let meta = store
            .set_with("k", "new", opts().expected_version(2))
            .unwrap();

        assert_eq!(meta.version, 3);
        assert_eq!(store.get("k").unwrap().unwrap().version, 3);
    }

    #[test]
    fn fails_on_live_key_with_lower_version() {
        let mut store = live_store();

        assert_write_fails(&mut store, opts().expected_version(1), mismatch(1, Some(2)));
    }

    #[test]
    fn fails_on_live_key_with_higher_version() {
        let mut store = live_store();

        assert_write_fails(&mut store, opts().expected_version(3), mismatch(3, Some(2)));
    }

    #[test]
    fn fails_on_expired_key_even_with_its_old_version() {
        let mut store = expired_store();

        assert_write_fails(&mut store, opts().expected_version(2), mismatch(2, None));
    }

    #[test]
    fn version_zero_never_matches_absent_key() {
        let mut store = absent_store();

        assert_write_fails(&mut store, opts().expected_version(0), mismatch(0, None));
    }
}

mod combined_preconditions {
    use super::*;

    #[test]
    fn present_and_version_succeed_on_matching_live_key_with_ttl() {
        let mut store = live_store();
        let options = opts().only_if_present().expected_version(2).ttl_ms(50);

        let meta = store.set_with("k", "new", options).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 3,
                expires_at: Some(START_MS + 50),
            }
        );
    }

    #[test]
    fn present_and_version_fail_with_not_found_on_absent_key() {
        let mut store = absent_store();
        let options = opts().only_if_present().expected_version(1);

        assert_write_fails(&mut store, options, not_found());
    }

    #[test]
    fn present_and_version_fail_with_not_found_on_expired_key() {
        let mut store = expired_store();
        let options = opts().only_if_present().expected_version(2);

        assert_write_fails(&mut store, options, not_found());
    }

    #[test]
    fn present_and_version_fail_with_mismatch_on_live_key() {
        let mut store = live_store();
        let options = opts().only_if_present().expected_version(1);

        assert_write_fails(&mut store, options, mismatch(1, Some(2)));
    }

    #[test]
    fn absent_and_ttl_succeed_on_absent_key() {
        let mut store = absent_store();
        let options = opts().only_if_absent().ttl_ms(10);

        let meta = store.set_with("k", "new", options).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: Some(START_MS + 10),
            }
        );
    }

    #[test]
    fn absent_and_ttl_succeed_on_expired_key() {
        let mut store = expired_store();
        let now = START_MS + TTL_MS;
        let options = opts().only_if_absent().ttl_ms(10);

        let meta = store.set_with("k", "new", options).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: Some(now + 10),
            }
        );
    }

    #[test]
    fn absent_and_version_fail_with_mismatch_on_absent_key() {
        let mut store = absent_store();
        let options = opts().only_if_absent().expected_version(1);

        assert_write_fails(&mut store, options, mismatch(1, None));
    }

    #[test]
    fn absent_and_version_fail_with_mismatch_on_expired_key() {
        let mut store = expired_store();
        let options = opts().only_if_absent().expected_version(2);

        assert_write_fails(&mut store, options, mismatch(2, None));
    }

    #[test]
    fn absent_and_present_fail_with_not_found_on_absent_key() {
        let mut store = absent_store();
        let options = opts().only_if_absent().only_if_present();

        assert_write_fails(&mut store, options, not_found());
    }

    #[test]
    fn absent_and_present_fail_with_not_found_on_expired_key() {
        let mut store = expired_store();
        let options = opts().only_if_absent().only_if_present();

        assert_write_fails(&mut store, options, not_found());
    }
}

mod precedence {
    use super::*;

    fn all_preconditions(version: u64) -> WriteOptions {
        opts()
            .only_if_absent()
            .only_if_present()
            .expected_version(version)
            .ttl_ms(10)
    }

    #[test]
    fn empty_key_beats_every_precondition() {
        let mut store = live_store();
        let before = snapshot(&store);

        let err = store
            .set_with("", "new", all_preconditions(99))
            .unwrap_err();

        assert_eq!(err, KvError::EmptyKey);
        assert_eq!(snapshot(&store), before);
    }

    #[test]
    fn already_exists_beats_not_found_and_mismatch_on_live_key() {
        let mut store = live_store();

        assert_write_fails(&mut store, all_preconditions(99), already_exists());
    }

    #[test]
    fn not_found_beats_mismatch_on_absent_key() {
        let mut store = absent_store();

        assert_write_fails(&mut store, all_preconditions(99), not_found());
    }

    #[test]
    fn not_found_beats_mismatch_on_expired_key() {
        let mut store = expired_store();

        assert_write_fails(&mut store, all_preconditions(2), not_found());
    }

    #[test]
    fn already_exists_beats_mismatch_on_live_key() {
        let mut store = live_store();
        let options = opts().only_if_absent().expected_version(99);

        assert_write_fails(&mut store, options, already_exists());
    }
}

mod failed_write_keeps_state {
    use super::*;

    #[test]
    fn live_value_version_and_expiry_are_unchanged() {
        let mut store = live_store();
        let options = opts().expected_version(1).ttl_ms(5_000);

        store.set_with("k", "new", options).unwrap_err();

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"v2".to_vec());
        assert_eq!(entry.version, 2);
        assert_eq!(entry.expires_at, Some(START_MS + TTL_MS));
    }

    #[test]
    fn live_entry_still_expires_on_schedule() {
        let mut store = live_store();
        store
            .set_with("k", "new", opts().only_if_absent().ttl_ms(5_000))
            .unwrap_err();

        store.clock().advance(TTL_MS);

        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn next_successful_write_continues_from_untouched_version() {
        let mut store = live_store();
        store
            .set_with("k", "new", opts().expected_version(7))
            .unwrap_err();

        let meta = store.set("k", "next").unwrap();

        assert_eq!(meta.version, 3);
    }

    #[test]
    fn failed_write_does_not_create_absent_key() {
        let mut store = absent_store();
        store
            .set_with("k", "new", opts().only_if_present())
            .unwrap_err();

        let meta = store.set("k", "next").unwrap();

        assert_eq!(store.len(), 2);
        assert_eq!(meta.version, 1);
    }

    #[test]
    fn failed_write_does_not_revive_expired_key() {
        let mut store = expired_store();
        store
            .set_with("k", "new", opts().expected_version(2))
            .unwrap_err();

        let meta = store.set("k", "next").unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn failed_write_inside_transaction_leaves_view_and_outer_state_unchanged() {
        let mut store = live_store();
        store.begin();
        assert_write_fails(&mut store, opts().expected_version(1), mismatch(1, Some(2)));

        store.commit().unwrap();

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"v2".to_vec());
        assert_eq!(entry.version, 2);
    }
}

mod delete_if_version {
    use super::*;

    #[test]
    fn removes_live_key_on_matching_version() {
        let mut store = live_store();

        assert!(store.delete_if_version("k", 2).unwrap());

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn recreating_after_conditional_delete_starts_at_version_one() {
        let mut store = live_store();
        store.delete_if_version("k", 2).unwrap();

        let meta = store.set("k", "again").unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn fails_with_actual_version_on_mismatch() {
        let mut store = live_store();
        let before = snapshot(&store);

        let err = store.delete_if_version("k", 1).unwrap_err();

        assert_eq!(err, mismatch(1, Some(2)));
        assert_eq!(snapshot(&store), before);
    }

    #[test]
    fn fails_with_no_actual_version_on_absent_key() {
        let mut store = absent_store();
        let before = snapshot(&store);

        let err = store.delete_if_version("k", 1).unwrap_err();

        assert_eq!(err, mismatch(1, None));
        assert_eq!(snapshot(&store), before);
    }

    #[test]
    fn fails_with_no_actual_version_on_expired_key() {
        let mut store = expired_store();
        let before = snapshot(&store);

        let err = store.delete_if_version("k", 2).unwrap_err();

        assert_eq!(err, mismatch(2, None));
        assert_eq!(snapshot(&store), before);
    }

    #[test]
    fn rejects_empty_key() {
        let mut store = live_store();

        assert_eq!(
            store.delete_if_version("", 1).unwrap_err(),
            KvError::EmptyKey
        );
    }
}
