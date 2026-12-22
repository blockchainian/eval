use p2_kv_store::{KvError, KvStore, ManualClock, WriteMetadata, WriteOptions};

use crate::support::{entry, put_with_ttl, store_at};

/// Creates a store where "key" was live and has just expired.
fn store_with_expired_key() -> KvStore<ManualClock> {
    let mut store = store_at(0);
    put_with_ttl(&mut store, "key", "expired", 100);
    store.clock().advance_ms(100);

    store
}

fn already_exists() -> KvError {
    KvError::KeyAlreadyExists {
        key: "key".to_owned(),
    }
}

fn not_found() -> KvError {
    KvError::KeyNotFound {
        key: "key".to_owned(),
    }
}

fn version_mismatch(expected: u64, actual: Option<u64>) -> KvError {
    KvError::VersionMismatch {
        key: "key".to_owned(),
        expected,
        actual,
    }
}

mod only_if_absent {
    use super::*;

    #[test]
    fn creates_an_absent_key() {
        let mut store = store_at(0);

        let metadata = store
            .put_with_options("key", "value", WriteOptions::new().only_if_absent())
            .unwrap();

        assert_eq!(metadata.version, 1);
        assert_eq!(store.get("key"), Ok(Some(entry("key", "value", 1, None))));
    }

    #[test]
    fn fails_on_a_live_key() {
        let mut store = store_at(0);
        store.put("key", "original").unwrap();

        let result = store.put_with_options("key", "new", WriteOptions::new().only_if_absent());

        assert_eq!(result, Err(already_exists()));
    }

    #[test]
    fn recreates_an_expired_key_at_version_one() {
        let mut store = store_with_expired_key();

        let metadata = store
            .put_with_options("key", "new", WriteOptions::new().only_if_absent())
            .unwrap();

        assert_eq!(metadata.version, 1);
        assert_eq!(store.get("key"), Ok(Some(entry("key", "new", 1, None))));
    }
}

mod only_if_present {
    use super::*;

    #[test]
    fn overwrites_a_live_key() {
        let mut store = store_at(0);
        store.put("key", "original").unwrap();

        let metadata = store
            .put_with_options("key", "new", WriteOptions::new().only_if_present())
            .unwrap();

        assert_eq!(metadata.version, 2);
        assert_eq!(store.get("key"), Ok(Some(entry("key", "new", 2, None))));
    }

    #[test]
    fn fails_on_an_absent_key_without_creating_it() {
        let mut store = store_at(0);

        let result = store.put_with_options("key", "new", WriteOptions::new().only_if_present());

        assert_eq!(result, Err(not_found()));
        assert!(store.is_empty());
    }

    #[test]
    fn fails_on_an_expired_key() {
        let mut store = store_with_expired_key();

        let result = store.put_with_options("key", "new", WriteOptions::new().only_if_present());

        assert_eq!(result, Err(not_found()));
        assert_eq!(store.get("key"), Ok(None));
    }
}

mod expected_version {
    use super::*;

    #[test]
    fn overwrites_when_the_version_matches() {
        let mut store = store_at(0);
        store.put("key", "original").unwrap();

        let metadata = store
            .put_with_options("key", "new", WriteOptions::new().expected_version(1))
            .unwrap();

        assert_eq!(metadata.version, 2);
    }

    #[test]
    fn fails_on_a_different_version_and_reports_the_live_one() {
        let mut store = store_at(0);
        store.put("key", "first").unwrap();
        store.put("key", "second").unwrap();

        let result = store.put_with_options("key", "new", WriteOptions::new().expected_version(1));

        assert_eq!(result, Err(version_mismatch(1, Some(2))));
    }

    #[test]
    fn fails_on_an_absent_key_even_when_expecting_version_zero() {
        let mut store = store_at(0);

        let result = store.put_with_options("key", "new", WriteOptions::new().expected_version(0));

        assert_eq!(result, Err(version_mismatch(0, None)));
        assert!(store.is_empty());
    }

    #[test]
    fn fails_on_an_expired_key_without_reporting_its_old_version() {
        let mut store = store_with_expired_key();

        let result = store.put_with_options("key", "new", WriteOptions::new().expected_version(1));

        assert_eq!(result, Err(version_mismatch(1, None)));
    }
}

mod combined_preconditions {
    use super::*;

    #[test]
    fn already_exists_takes_precedence_over_version_mismatch() {
        let mut store = store_at(0);
        store.put("key", "original").unwrap();
        let options = WriteOptions::new().expected_version(9).only_if_absent();

        let result = store.put_with_options("key", "new", options);

        assert_eq!(result, Err(already_exists()));
    }

    #[test]
    fn not_found_takes_precedence_over_version_mismatch() {
        let mut store = store_at(0);
        let options = WriteOptions::new().expected_version(9).only_if_present();

        let result = store.put_with_options("key", "new", options);

        assert_eq!(result, Err(not_found()));
    }

    #[test]
    fn only_if_absent_with_expected_version_fails_on_an_absent_key() {
        let mut store = store_at(0);
        let options = WriteOptions::new().only_if_absent().expected_version(1);

        let result = store.put_with_options("key", "new", options);

        assert_eq!(result, Err(version_mismatch(1, None)));
    }

    #[test]
    fn only_if_present_with_wrong_version_fails_on_a_live_key() {
        let mut store = store_at(0);
        store.put("key", "original").unwrap();
        let options = WriteOptions::new().only_if_present().expected_version(9);

        let result = store.put_with_options("key", "new", options);

        assert_eq!(result, Err(version_mismatch(9, Some(1))));
    }

    #[test]
    fn only_if_absent_with_only_if_present_fails_on_a_live_key() {
        let mut store = store_at(0);
        store.put("key", "original").unwrap();
        let options = WriteOptions::new().only_if_absent().only_if_present();

        let result = store.put_with_options("key", "new", options);

        assert_eq!(result, Err(already_exists()));
    }

    #[test]
    fn only_if_absent_with_only_if_present_fails_on_an_absent_key() {
        let mut store = store_at(0);
        let options = WriteOptions::new().only_if_absent().only_if_present();

        let result = store.put_with_options("key", "new", options);

        assert_eq!(result, Err(not_found()));
    }

    #[test]
    fn satisfied_preconditions_apply_the_ttl() {
        let mut store = store_at(1_000);
        store.put("key", "original").unwrap();
        let options = WriteOptions::new()
            .ttl_ms(500)
            .only_if_present()
            .expected_version(1);

        let metadata = store.put_with_options("key", "new", options);

        assert_eq!(
            metadata,
            Ok(WriteMetadata {
                version: 2,
                expires_at_ms: Some(1_500),
            })
        );
    }
}

#[test]
fn failed_writes_leave_value_version_and_ttl_unchanged() {
    let failing_options = [
        WriteOptions::new().ttl_ms(9_000).only_if_absent(),
        WriteOptions::new().ttl_ms(9_000).expected_version(9),
    ];

    for options in failing_options {
        let mut store = store_at(0);
        store.put("key", "first").unwrap();
        put_with_ttl(&mut store, "key", "original", 100);

        let result = store.put_with_options("key", "new", options);

        assert!(result.is_err(), "{options:?} should fail");
        assert_eq!(
            store.get("key"),
            Ok(Some(entry("key", "original", 2, Some(100)))),
            "{options:?} should change nothing"
        );
    }
}
