use p2_kv_store::{KvStore, ManualClock, PutOptions, StoreError};

use crate::{create_store, read_value, START_MS};

const KEY: &str = "user";

fn create_store_with_live_key() -> KvStore<ManualClock> {
    let mut store = create_store();
    store.put(KEY, "first").unwrap();
    store.put(KEY, "second").unwrap();
    store
}

fn create_store_with_expired_key() -> KvStore<ManualClock> {
    let mut store = create_store();
    store
        .put_with_options(KEY, "expired", PutOptions::new().ttl_ms(10))
        .unwrap();
    store.clock().advance_ms(10);
    store
}

fn assert_write_fails_without_changes(
    store: &mut KvStore<ManualClock>,
    options: PutOptions,
    expected_error: StoreError,
) {
    let entry_before = store.get(KEY).unwrap();

    let result = store.put_with_options(KEY, "rejected", options);

    assert_eq!(result, Err(expected_error));
    assert_eq!(store.get(KEY).unwrap(), entry_before);
}

fn key_already_exists() -> StoreError {
    StoreError::KeyAlreadyExists {
        key: KEY.to_owned(),
    }
}

fn key_not_found() -> StoreError {
    StoreError::KeyNotFound {
        key: KEY.to_owned(),
    }
}

fn version_mismatch(expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: KEY.to_owned(),
        expected,
        actual,
    }
}

mod only_if_absent {
    use super::*;

    #[test]
    fn creates_an_absent_or_expired_key() {
        for mut store in [create_store(), create_store_with_expired_key()] {
            let metadata = store
                .put_with_options(KEY, "created", PutOptions::new().only_if_absent())
                .unwrap();

            assert_eq!(metadata.version, 1);
            assert_eq!(read_value(&store, KEY), Some(b"created".to_vec()));
        }
    }

    #[test]
    fn fails_on_a_live_key() {
        assert_write_fails_without_changes(
            &mut create_store_with_live_key(),
            PutOptions::new().only_if_absent(),
            key_already_exists(),
        );
    }
}

mod only_if_present {
    use super::*;

    #[test]
    fn overwrites_a_live_key() {
        let mut store = create_store_with_live_key();

        let metadata = store
            .put_with_options(KEY, "third", PutOptions::new().only_if_present())
            .unwrap();

        assert_eq!(metadata.version, 3);
        assert_eq!(read_value(&store, KEY), Some(b"third".to_vec()));
    }

    #[test]
    fn fails_on_an_absent_or_expired_key() {
        for mut store in [create_store(), create_store_with_expired_key()] {
            assert_write_fails_without_changes(
                &mut store,
                PutOptions::new().only_if_present(),
                key_not_found(),
            );
        }
    }
}

mod expected_version {
    use super::*;

    #[test]
    fn overwrites_on_a_matching_version() {
        let mut store = create_store_with_live_key();

        let metadata = store
            .put_with_options(KEY, "third", PutOptions::new().expected_version(2))
            .unwrap();

        assert_eq!(metadata.version, 3);
    }

    #[test]
    fn fails_on_a_different_version() {
        assert_write_fails_without_changes(
            &mut create_store_with_live_key(),
            PutOptions::new().expected_version(1),
            version_mismatch(1, Some(2)),
        );
    }

    #[test]
    fn fails_on_an_absent_or_expired_key() {
        for mut store in [create_store(), create_store_with_expired_key()] {
            assert_write_fails_without_changes(
                &mut store,
                PutOptions::new().expected_version(1),
                version_mismatch(1, None),
            );
        }
    }

    #[test]
    fn zero_does_not_match_an_absent_key() {
        assert_write_fails_without_changes(
            &mut create_store(),
            PutOptions::new().expected_version(0),
            version_mismatch(0, None),
        );
    }
}

mod combined {
    use super::*;

    #[test]
    fn preconditions_and_ttl_apply_together() {
        let mut store = create_store_with_live_key();
        let options = PutOptions::new()
            .only_if_present()
            .expected_version(2)
            .ttl_ms(50);

        let metadata = store.put_with_options(KEY, "third", options).unwrap();

        assert_eq!(metadata.version, 3);
        assert_eq!(metadata.expires_at_ms, Some(START_MS + 50));
    }

    #[test]
    fn only_if_absent_is_checked_before_expected_version() {
        let options = PutOptions::new().only_if_absent().expected_version(9);

        assert_write_fails_without_changes(
            &mut create_store_with_live_key(),
            options,
            key_already_exists(),
        );
        assert_write_fails_without_changes(&mut create_store(), options, version_mismatch(9, None));
    }

    #[test]
    fn only_if_present_is_checked_before_expected_version() {
        let options = PutOptions::new().only_if_present().expected_version(9);

        assert_write_fails_without_changes(&mut create_store(), options, key_not_found());
        assert_write_fails_without_changes(
            &mut create_store_with_live_key(),
            options,
            version_mismatch(9, Some(2)),
        );
    }

    #[test]
    fn only_if_absent_with_only_if_present_always_fails() {
        let options = PutOptions::new().only_if_absent().only_if_present();

        assert_write_fails_without_changes(
            &mut create_store_with_live_key(),
            options,
            key_already_exists(),
        );
        assert_write_fails_without_changes(&mut create_store(), options, key_not_found());
    }
}

mod inside_a_transaction {
    use super::*;

    #[test]
    fn preconditions_see_uncommitted_changes() {
        let mut store = create_store_with_live_key();
        store.begin_transaction();
        store.delete(KEY).unwrap();

        assert_write_fails_without_changes(
            &mut store,
            PutOptions::new().expected_version(2),
            version_mismatch(2, None),
        );

        let metadata = store
            .put_with_options(KEY, "recreated", PutOptions::new().only_if_absent())
            .unwrap();
        assert_eq!(metadata.version, 1);
    }
}
