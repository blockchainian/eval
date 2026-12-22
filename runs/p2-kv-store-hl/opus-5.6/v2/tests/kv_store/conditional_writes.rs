use p2_kv_store::{KvError, KvStore, ManualClock, WriteOptions};

use crate::{new_store, read_value, set_with_ttl};

fn store_with_live_key() -> KvStore<ManualClock> {
    let mut store = new_store();
    store.set("a", "old").unwrap();
    store
}

fn store_with_expired_key() -> KvStore<ManualClock> {
    let mut store = new_store();
    set_with_ttl(&mut store, "a", "old", 10);
    store.clock().advance(10);
    store
}

fn already_exists() -> KvError {
    KvError::KeyAlreadyExists {
        key: "a".to_owned(),
    }
}

fn not_found() -> KvError {
    KvError::KeyNotFound {
        key: "a".to_owned(),
    }
}

fn version_mismatch(expected: u64, actual: Option<u64>) -> KvError {
    KvError::VersionMismatch {
        key: "a".to_owned(),
        expected,
        actual,
    }
}

/// Attempts a write that must fail and checks that nothing visible changed.
fn assert_write_rejected(
    mut store: KvStore<ManualClock>,
    options: WriteOptions,
    expected_error: KvError,
) {
    let entries_before = store.scan_prefix("", None);

    let result = store.set_with_options("a", "new", &options);

    assert_eq!(result, Err(expected_error));
    assert_eq!(store.scan_prefix("", None), entries_before);
    assert_eq!(store.len(), entries_before.len());
}

/// Attempts a write that must succeed and checks the version it assigned.
fn assert_write_accepted(
    mut store: KvStore<ManualClock>,
    options: WriteOptions,
    expected_version: u64,
) {
    let metadata = store.set_with_options("a", "new", &options).unwrap();

    assert_eq!(metadata.version, expected_version);
    assert_eq!(read_value(&store, "a").as_deref(), Some("new"));
}

mod only_if_absent {
    use super::*;

    #[test]
    fn creates_an_absent_key() {
        assert_write_accepted(new_store(), WriteOptions::new().only_if_absent(), 1);
    }

    #[test]
    fn recreates_an_expired_key() {
        let options = WriteOptions::new().only_if_absent();
        assert_write_accepted(store_with_expired_key(), options, 1);
    }

    #[test]
    fn rejects_a_live_key() {
        let options = WriteOptions::new().only_if_absent();
        assert_write_rejected(store_with_live_key(), options, already_exists());
    }
}

mod only_if_present {
    use super::*;

    #[test]
    fn overwrites_a_live_key() {
        let options = WriteOptions::new().only_if_present();
        assert_write_accepted(store_with_live_key(), options, 2);
    }

    #[test]
    fn rejects_an_absent_key() {
        let options = WriteOptions::new().only_if_present();
        assert_write_rejected(new_store(), options, not_found());
    }

    #[test]
    fn rejects_an_expired_key() {
        let options = WriteOptions::new().only_if_present();
        assert_write_rejected(store_with_expired_key(), options, not_found());
    }
}

mod expected_version {
    use super::*;

    #[test]
    fn overwrites_a_matching_version() {
        let options = WriteOptions::new().expect_version(1);
        assert_write_accepted(store_with_live_key(), options, 2);
    }

    #[test]
    fn rejects_a_different_version() {
        let options = WriteOptions::new().expect_version(7);
        assert_write_rejected(store_with_live_key(), options, version_mismatch(7, Some(1)));
    }

    #[test]
    fn rejects_an_absent_key() {
        let options = WriteOptions::new().expect_version(1);
        assert_write_rejected(new_store(), options, version_mismatch(1, None));
    }

    #[test]
    fn rejects_an_expired_key() {
        let options = WriteOptions::new().expect_version(1);
        assert_write_rejected(store_with_expired_key(), options, version_mismatch(1, None));
    }

    #[test]
    fn does_not_treat_version_zero_as_absent() {
        let options = WriteOptions::new().expect_version(0);
        assert_write_rejected(new_store(), options, version_mismatch(0, None));
    }
}

mod combined_preconditions {
    use super::*;

    #[test]
    fn reports_an_empty_key_first() {
        let mut store = store_with_live_key();
        let options = WriteOptions::new()
            .only_if_absent()
            .only_if_present()
            .expect_version(9);

        let result = store.set_with_options("", "new", &options);

        assert_eq!(result, Err(KvError::EmptyKey));
    }

    #[test]
    fn reports_already_exists_before_version_mismatch() {
        let options = WriteOptions::new().only_if_absent().expect_version(9);
        assert_write_rejected(store_with_live_key(), options, already_exists());
    }

    #[test]
    fn reports_not_found_before_version_mismatch() {
        let options = WriteOptions::new().only_if_present().expect_version(9);
        assert_write_rejected(new_store(), options, not_found());
    }

    #[test]
    fn never_accepts_only_if_absent_with_only_if_present() {
        let options = WriteOptions::new().only_if_absent().only_if_present();

        assert_write_rejected(store_with_live_key(), options.clone(), already_exists());
        assert_write_rejected(new_store(), options, not_found());
    }

    #[test]
    fn never_accepts_only_if_absent_with_an_expected_version() {
        let options = WriteOptions::new().only_if_absent().expect_version(1);
        assert_write_rejected(new_store(), options, version_mismatch(1, None));
    }

    #[test]
    fn applies_the_ttl_when_every_precondition_holds() {
        let mut store = store_with_live_key();
        let options = WriteOptions::new()
            .only_if_present()
            .expect_version(1)
            .with_ttl_millis(50);

        let metadata = store.set_with_options("a", "new", &options).unwrap();

        assert_eq!(metadata.version, 2);
        assert_eq!(metadata.expires_at_millis, Some(1_050));
    }

    #[test]
    fn keeps_the_old_ttl_when_a_precondition_fails() {
        let mut store = new_store();
        set_with_ttl(&mut store, "a", "old", 10);
        let options = WriteOptions::new().expect_version(9).with_ttl_millis(500);

        store.set_with_options("a", "new", &options).unwrap_err();
        store.clock().advance(10);

        assert_eq!(store.get("a"), Ok(None));
    }
}
