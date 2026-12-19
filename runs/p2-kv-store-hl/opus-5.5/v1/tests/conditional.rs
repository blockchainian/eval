use p2_kv_store::{Entry, EntryMeta, KvError, KvStore, ManualClock, WriteOptions};

const START_MS: u64 = 1_000;

fn new_store() -> (KvStore<ManualClock>, ManualClock) {
    let clock = ManualClock::new(START_MS);
    let store = KvStore::with_clock(clock.clone());

    (store, clock)
}

/// Returns a store whose key `k` is live with version 2 and value `v2`.
fn store_with_live_key() -> (KvStore<ManualClock>, ManualClock) {
    let (mut store, clock) = new_store();
    store.set("k", "v1").unwrap();
    store.set_with("k", "v2", options().ttl(500)).unwrap();

    (store, clock)
}

/// Returns a store whose key `k` reached version 2 and then expired.
fn store_with_expired_key() -> (KvStore<ManualClock>, ManualClock) {
    let (mut store, clock) = new_store();
    store.set("k", "v1").unwrap();
    store.set_with("k", "v2", options().ttl(10)).unwrap();
    clock.advance(10);

    (store, clock)
}

fn options() -> WriteOptions {
    WriteOptions::default()
}

fn already_exists(key: &str) -> KvError {
    KvError::KeyAlreadyExists {
        key: key.to_owned(),
    }
}

fn not_found(key: &str) -> KvError {
    KvError::KeyNotFound {
        key: key.to_owned(),
    }
}

fn mismatch(key: &str, expected: u64, actual: Option<u64>) -> KvError {
    KvError::VersionMismatch {
        key: key.to_owned(),
        expected,
        actual,
    }
}

fn snapshot(store: &KvStore<ManualClock>) -> (Vec<Entry>, usize) {
    (store.scan("", None), store.len())
}

mod if_absent {
    use super::*;

    #[test]
    fn succeeds_on_missing_key_with_version_one() {
        let (mut store, _clock) = new_store();

        let meta = store.set_with("k", "v", options().if_absent()).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: None
            }
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v".to_vec());
    }

    #[test]
    fn fails_on_live_key() {
        let (mut store, _clock) = store_with_live_key();

        let err = store
            .set_with("k", "new", options().if_absent())
            .unwrap_err();

        assert_eq!(err, already_exists("k"));
    }

    #[test]
    fn succeeds_on_expired_key_with_version_one() {
        let (mut store, _clock) = store_with_expired_key();

        let meta = store.set_with("k", "new", options().if_absent()).unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn succeeds_on_deleted_key_with_version_one() {
        let (mut store, _clock) = store_with_live_key();
        store.delete("k").unwrap();

        let meta = store.set_with("k", "new", options().if_absent()).unwrap();

        assert_eq!(meta.version, 1);
    }
}

mod if_present {
    use super::*;

    #[test]
    fn fails_on_missing_key() {
        let (mut store, _clock) = new_store();

        let err = store
            .set_with("k", "v", options().if_present())
            .unwrap_err();

        assert_eq!(err, not_found("k"));
    }

    #[test]
    fn succeeds_on_live_key_and_increments_version() {
        let (mut store, _clock) = store_with_live_key();

        let meta = store.set_with("k", "v3", options().if_present()).unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 3,
                expires_at: None
            }
        );
        assert_eq!(store.get("k").unwrap().unwrap().value, b"v3".to_vec());
    }

    #[test]
    fn fails_on_expired_key() {
        let (mut store, _clock) = store_with_expired_key();

        let err = store
            .set_with("k", "new", options().if_present())
            .unwrap_err();

        assert_eq!(err, not_found("k"));
    }
}

mod if_version {
    use super::*;

    #[test]
    fn fails_on_missing_key_without_actual() {
        let (mut store, _clock) = new_store();

        let err = store
            .set_with("k", "v", options().if_version(1))
            .unwrap_err();

        assert_eq!(err, mismatch("k", 1, None));
    }

    #[test]
    fn fails_on_missing_key_even_when_expecting_zero() {
        let (mut store, _clock) = new_store();

        let err = store
            .set_with("k", "v", options().if_version(0))
            .unwrap_err();

        assert_eq!(err, mismatch("k", 0, None));
    }

    #[test]
    fn succeeds_on_matching_live_version() {
        let (mut store, _clock) = store_with_live_key();

        let meta = store.set_with("k", "v3", options().if_version(2)).unwrap();

        assert_eq!(meta.version, 3);
    }

    #[test]
    fn fails_on_lower_live_version_with_actual() {
        let (mut store, _clock) = store_with_live_key();

        let err = store
            .set_with("k", "v3", options().if_version(1))
            .unwrap_err();

        assert_eq!(err, mismatch("k", 1, Some(2)));
    }

    #[test]
    fn fails_on_higher_live_version_with_actual() {
        let (mut store, _clock) = store_with_live_key();

        let err = store
            .set_with("k", "v3", options().if_version(3))
            .unwrap_err();

        assert_eq!(err, mismatch("k", 3, Some(2)));
    }

    #[test]
    fn fails_on_expired_key_without_actual() {
        let (mut store, _clock) = store_with_expired_key();

        let err = store
            .set_with("k", "new", options().if_version(2))
            .unwrap_err();

        assert_eq!(err, mismatch("k", 2, None));
    }

    #[test]
    fn chained_writes_track_versions() {
        let (mut store, _clock) = new_store();
        store.set("k", "v1").unwrap();

        let second = store.set_with("k", "v2", options().if_version(1)).unwrap();
        let third = store.set_with("k", "v3", options().if_version(2)).unwrap();
        let stale = store
            .set_with("k", "v4", options().if_version(2))
            .unwrap_err();

        assert_eq!(second.version, 2);
        assert_eq!(third.version, 3);
        assert_eq!(stale, mismatch("k", 2, Some(3)));
    }
}

mod combined {
    use super::*;

    #[test]
    fn if_present_and_matching_version_succeeds_on_live_key() {
        let (mut store, _clock) = store_with_live_key();

        let meta = store
            .set_with("k", "v3", options().if_present().if_version(2))
            .unwrap();

        assert_eq!(meta.version, 3);
    }

    #[test]
    fn if_present_and_version_fails_with_not_found_on_missing_key() {
        let (mut store, _clock) = new_store();

        let err = store
            .set_with("k", "v", options().if_present().if_version(1))
            .unwrap_err();

        assert_eq!(err, not_found("k"));
    }

    #[test]
    fn if_present_and_version_fails_with_not_found_on_expired_key() {
        let (mut store, _clock) = store_with_expired_key();

        let err = store
            .set_with("k", "v", options().if_present().if_version(2))
            .unwrap_err();

        assert_eq!(err, not_found("k"));
    }

    #[test]
    fn if_present_and_wrong_version_fails_with_mismatch_on_live_key() {
        let (mut store, _clock) = store_with_live_key();

        let err = store
            .set_with("k", "v3", options().if_present().if_version(7))
            .unwrap_err();

        assert_eq!(err, mismatch("k", 7, Some(2)));
    }

    #[test]
    fn if_absent_and_version_fails_with_already_exists_on_live_key() {
        let (mut store, _clock) = store_with_live_key();

        let err = store
            .set_with("k", "v3", options().if_absent().if_version(2))
            .unwrap_err();

        assert_eq!(err, already_exists("k"));
    }

    #[test]
    fn if_absent_and_version_fails_with_mismatch_on_missing_key() {
        let (mut store, _clock) = new_store();

        let err = store
            .set_with("k", "v", options().if_absent().if_version(1))
            .unwrap_err();

        assert_eq!(err, mismatch("k", 1, None));
    }

    #[test]
    fn if_absent_and_if_present_fails_with_already_exists_on_live_key() {
        let (mut store, _clock) = store_with_live_key();

        let err = store
            .set_with("k", "v", options().if_absent().if_present())
            .unwrap_err();

        assert_eq!(err, already_exists("k"));
    }

    #[test]
    fn if_absent_and_if_present_fails_with_not_found_on_missing_key() {
        let (mut store, _clock) = new_store();

        let err = store
            .set_with("k", "v", options().if_absent().if_present())
            .unwrap_err();

        assert_eq!(err, not_found("k"));
    }

    #[test]
    fn if_absent_and_if_present_fails_with_not_found_on_expired_key() {
        let (mut store, _clock) = store_with_expired_key();

        let err = store
            .set_with("k", "v", options().if_absent().if_present())
            .unwrap_err();

        assert_eq!(err, not_found("k"));
    }
}

mod precedence {
    use super::*;

    fn all_conditions(expected: u64) -> WriteOptions {
        options().if_absent().if_present().if_version(expected)
    }

    #[test]
    fn empty_key_wins_over_every_condition() {
        let (mut store, _clock) = store_with_live_key();

        let err = store.set_with("", "v", all_conditions(99)).unwrap_err();

        assert_eq!(err, KvError::EmptyKey);
    }

    #[test]
    fn already_exists_wins_over_not_found_and_mismatch() {
        let (mut store, _clock) = store_with_live_key();

        let err = store.set_with("k", "v", all_conditions(99)).unwrap_err();

        assert_eq!(err, already_exists("k"));
    }

    #[test]
    fn not_found_wins_over_mismatch() {
        let (mut store, _clock) = new_store();

        let err = store
            .set_with("k", "v", options().if_present().if_version(99))
            .unwrap_err();

        assert_eq!(err, not_found("k"));
    }

    #[test]
    fn mismatch_is_reported_last() {
        let (mut store, _clock) = store_with_live_key();

        let err = store
            .set_with("k", "v", options().if_present().if_version(99))
            .unwrap_err();

        assert_eq!(err, mismatch("k", 99, Some(2)));
    }

    #[test]
    fn expired_key_counts_as_absent_for_every_level() {
        let (mut store, _clock) = store_with_expired_key();

        let all = store.set_with("k", "v", all_conditions(2)).unwrap_err();
        let absent_and_version = store
            .set_with("k", "v", options().if_absent().if_version(2))
            .unwrap_err();

        assert_eq!(all, not_found("k"));
        assert_eq!(absent_and_version, mismatch("k", 2, None));
    }
}

mod failed_write_keeps_state {
    use super::*;

    fn assert_rejected_without_change(
        store: &mut KvStore<ManualClock>,
        key: &str,
        options: WriteOptions,
    ) {
        let before = snapshot(store);

        assert!(store.set_with(key, "changed", options).is_err());

        assert_eq!(snapshot(store), before);
    }

    #[test]
    fn on_live_key() {
        let (mut store, _clock) = store_with_live_key();
        store.set("other", "o").unwrap();

        assert_rejected_without_change(&mut store, "k", options().if_absent().ttl(1));
        assert_rejected_without_change(&mut store, "k", options().if_version(1).ttl(1));
        assert_rejected_without_change(&mut store, "", options().ttl(1));

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"v2".to_vec());
        assert_eq!(entry.version, 2);
        assert_eq!(entry.expires_at, Some(START_MS + 500));
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn on_missing_key() {
        let (mut store, _clock) = new_store();
        store.set("other", "o").unwrap();

        assert_rejected_without_change(&mut store, "k", options().if_present());
        assert_rejected_without_change(&mut store, "k", options().if_version(1));

        assert_eq!(store.get("k").unwrap(), None);
        assert_eq!(store.len(), 1);
    }

    #[test]
    fn on_expired_key_keeps_it_expired() {
        let (mut store, clock) = store_with_expired_key();

        assert_rejected_without_change(&mut store, "k", options().if_present());
        assert_rejected_without_change(&mut store, "k", options().if_version(2));

        assert!(store.is_empty());
        assert_eq!(store.purge_expired(), 1);

        clock.set(START_MS);
        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn next_success_continues_from_unchanged_version() {
        let (mut store, _clock) = store_with_live_key();
        store
            .set_with("k", "x", options().if_version(9))
            .unwrap_err();

        let meta = store.set_with("k", "v3", options().if_version(2)).unwrap();

        assert_eq!(meta.version, 3);
    }

    #[test]
    fn inside_transaction() {
        let (mut store, _clock) = store_with_live_key();
        store.begin();
        store.set("k", "tx").unwrap();
        store.set("t", "t").unwrap();

        assert_rejected_without_change(&mut store, "k", options().if_absent());
        assert_rejected_without_change(&mut store, "k", options().if_version(2));
        assert_rejected_without_change(&mut store, "missing", options().if_present());
        assert_eq!(store.get("k").unwrap().unwrap().version, 3);
        assert_eq!(store.len(), 2);

        store.commit().unwrap();

        let entry = store.get("k").unwrap().unwrap();
        assert_eq!(entry.value, b"tx".to_vec());
        assert_eq!(entry.version, 3);
        assert_eq!(store.get("missing").unwrap(), None);
    }

    #[test]
    fn inside_transaction_does_not_leak_into_outer_scope_on_rollback() {
        let (mut store, _clock) = store_with_live_key();
        let before = snapshot(&store);
        store.begin();

        assert!(store.set_with("k", "x", options().if_version(1)).is_err());
        assert!(store.set_with("n", "x", options().if_present()).is_err());

        store.rollback().unwrap();

        assert_eq!(snapshot(&store), before);
    }

    #[test]
    fn delete_in_transaction_is_respected_by_conditions() {
        let (mut store, _clock) = store_with_live_key();
        store.begin();
        store.delete("k").unwrap();

        let present = store
            .set_with("k", "x", options().if_present())
            .unwrap_err();
        let version = store
            .set_with("k", "x", options().if_version(2))
            .unwrap_err();
        let absent = store.set_with("k", "x", options().if_absent()).unwrap();

        assert_eq!(present, not_found("k"));
        assert_eq!(version, mismatch("k", 2, None));
        assert_eq!(absent.version, 1);
    }
}

mod conditional_write_with_ttl {
    use super::*;

    #[test]
    fn if_absent_sets_expires_at() {
        let (mut store, clock) = new_store();
        clock.advance(25);

        let meta = store
            .set_with("k", "v", options().if_absent().ttl(100))
            .unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 1,
                expires_at: Some(START_MS + 125)
            }
        );
        assert_eq!(
            store.get("k").unwrap().unwrap().expires_at,
            Some(START_MS + 125)
        );
    }

    #[test]
    fn if_version_sets_expires_at() {
        let (mut store, _clock) = store_with_live_key();

        let meta = store
            .set_with("k", "v3", options().if_version(2).ttl(40))
            .unwrap();

        assert_eq!(
            meta,
            EntryMeta {
                version: 3,
                expires_at: Some(START_MS + 40)
            }
        );
    }

    #[test]
    fn if_present_sets_expires_at_and_expires() {
        let (mut store, clock) = store_with_live_key();

        let meta = store
            .set_with("k", "v3", options().if_present().ttl(40))
            .unwrap();
        clock.advance(40);

        assert_eq!(meta.expires_at, Some(START_MS + 40));
        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn if_present_without_ttl_clears_expires_at() {
        let (mut store, _clock) = store_with_live_key();

        let meta = store.set_with("k", "v3", options().if_present()).unwrap();

        assert_eq!(meta.expires_at, None);
    }
}

mod delete_if_version {
    use super::*;

    #[test]
    fn deletes_on_matching_version() {
        let (mut store, _clock) = store_with_live_key();

        assert_eq!(store.delete_if_version("k", 2), Ok(true));

        assert_eq!(store.get("k").unwrap(), None);
        assert!(store.is_empty());
    }

    #[test]
    fn recreate_after_delete_starts_at_version_one() {
        let (mut store, _clock) = store_with_live_key();
        store.delete_if_version("k", 2).unwrap();

        let meta = store.set("k", "v").unwrap();

        assert_eq!(meta.version, 1);
    }

    #[test]
    fn mismatch_reports_actual_version() {
        let (mut store, _clock) = store_with_live_key();

        let err = store.delete_if_version("k", 1).unwrap_err();

        assert_eq!(err, mismatch("k", 1, Some(2)));
    }

    #[test]
    fn missing_key_reports_mismatch_without_actual() {
        let (mut store, _clock) = new_store();

        let err = store.delete_if_version("k", 1).unwrap_err();

        assert_eq!(err, mismatch("k", 1, None));
    }

    #[test]
    fn expired_key_reports_mismatch_without_actual() {
        let (mut store, _clock) = store_with_expired_key();

        let err = store.delete_if_version("k", 2).unwrap_err();

        assert_eq!(err, mismatch("k", 2, None));
    }

    #[test]
    fn empty_key_is_rejected() {
        let (mut store, _clock) = new_store();

        assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
    }

    #[test]
    fn failure_keeps_state() {
        let (mut store, _clock) = store_with_live_key();
        store.set("other", "o").unwrap();
        let before = snapshot(&store);

        assert!(store.delete_if_version("k", 1).is_err());
        assert!(store.delete_if_version("k", 3).is_err());
        assert!(store.delete_if_version("missing", 1).is_err());

        assert_eq!(snapshot(&store), before);
        assert_eq!(store.get("k").unwrap().unwrap().version, 2);
    }

    #[test]
    fn failure_keeps_expired_entry_for_purge() {
        let (mut store, _clock) = store_with_expired_key();

        assert!(store.delete_if_version("k", 2).is_err());

        assert_eq!(store.purge_expired(), 1);
    }

    #[test]
    fn inside_transaction_respects_uncommitted_version() {
        let (mut store, _clock) = store_with_live_key();
        store.begin();
        store.set("k", "tx").unwrap();

        let stale = store.delete_if_version("k", 2).unwrap_err();

        assert_eq!(stale, mismatch("k", 2, Some(3)));
        assert_eq!(store.get("k").unwrap().unwrap().value, b"tx".to_vec());

        assert_eq!(store.delete_if_version("k", 3), Ok(true));
        assert_eq!(store.get("k").unwrap(), None);

        store.rollback().unwrap();

        assert_eq!(store.get("k").unwrap().unwrap().version, 2);
    }
}
