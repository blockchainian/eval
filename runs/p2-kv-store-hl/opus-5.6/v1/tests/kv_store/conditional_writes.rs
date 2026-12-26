use p2_kv_store::{KvError, KvStore, ManualClock, WriteOptions};

use crate::{new_manual_store, read_value, START_MILLIS};

fn new_store_with_expired_key(key: &str) -> KvStore<ManualClock> {
    let mut store = new_manual_store();
    store
        .set_with(key, "expired", WriteOptions::new().ttl_millis(100))
        .unwrap();
    store.clock().advance(100);
    store
}

fn key_already_exists(key: &str) -> KvError {
    KvError::KeyAlreadyExists {
        key: key.to_string(),
    }
}

fn key_not_found(key: &str) -> KvError {
    KvError::KeyNotFound {
        key: key.to_string(),
    }
}

fn version_mismatch(key: &str, expected: u64, actual: Option<u64>) -> KvError {
    KvError::VersionMismatch {
        key: key.to_string(),
        expected,
        actual,
    }
}

mod only_if_absent {
    use super::*;

    #[test]
    fn creates_an_absent_key() {
        let mut store = new_manual_store();

        let metadata = store
            .set_with("a", "1", WriteOptions::new().only_if_absent())
            .unwrap();

        assert_eq!(metadata.version, 1);
        assert_eq!(read_value(&store, "a"), Some(b"1".as_slice()));
    }

    #[test]
    fn rejects_a_live_key() {
        let mut store = new_manual_store();
        store.set("a", "1").unwrap();

        let result = store.set_with("a", "2", WriteOptions::new().only_if_absent());

        assert_eq!(result, Err(key_already_exists("a")));
    }

    #[test]
    fn recreates_an_expired_key() {
        let mut store = new_store_with_expired_key("a");

        let metadata = store
            .set_with("a", "2", WriteOptions::new().only_if_absent())
            .unwrap();

        assert_eq!(metadata.version, 1);
    }
}

mod only_if_present {
    use super::*;

    #[test]
    fn overwrites_a_live_key() {
        let mut store = new_manual_store();
        store.set("a", "1").unwrap();

        let metadata = store
            .set_with("a", "2", WriteOptions::new().only_if_present())
            .unwrap();

        assert_eq!(metadata.version, 2);
        assert_eq!(read_value(&store, "a"), Some(b"2".as_slice()));
    }

    #[test]
    fn rejects_an_absent_key_without_creating_it() {
        let mut store = new_manual_store();

        let result = store.set_with("a", "1", WriteOptions::new().only_if_present());

        assert_eq!(result, Err(key_not_found("a")));
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_an_expired_key() {
        let mut store = new_store_with_expired_key("a");

        let result = store.set_with("a", "2", WriteOptions::new().only_if_present());

        assert_eq!(result, Err(key_not_found("a")));
        assert_eq!(read_value(&store, "a"), None);
    }
}

mod expected_version {
    use super::*;

    #[test]
    fn overwrites_when_the_live_version_matches() {
        let mut store = new_manual_store();
        store.set("a", "1").unwrap();

        let metadata = store
            .set_with("a", "2", WriteOptions::new().expected_version(1))
            .unwrap();

        assert_eq!(metadata.version, 2);
    }

    #[test]
    fn reports_the_live_version_on_mismatch() {
        let mut store = new_manual_store();
        store.set("a", "1").unwrap();
        store.set("a", "2").unwrap();

        let result = store.set_with("a", "3", WriteOptions::new().expected_version(1));

        assert_eq!(result, Err(version_mismatch("a", 1, Some(2))));
    }

    #[test]
    fn rejects_an_absent_key_with_no_actual_version() {
        let mut store = new_manual_store();

        let result = store.set_with("a", "1", WriteOptions::new().expected_version(1));

        assert_eq!(result, Err(version_mismatch("a", 1, None)));
        assert!(store.is_empty());
    }

    #[test]
    fn rejects_an_expired_key_with_no_actual_version() {
        let mut store = new_store_with_expired_key("a");

        let result = store.set_with("a", "2", WriteOptions::new().expected_version(1));

        assert_eq!(result, Err(version_mismatch("a", 1, None)));
    }
}

mod combined_options {
    use super::*;

    #[test]
    fn satisfied_preconditions_apply_the_write_with_its_ttl() {
        let mut store = new_manual_store();
        store.set("a", "1").unwrap();
        let options = WriteOptions::new()
            .only_if_present()
            .expected_version(1)
            .ttl_millis(100);

        let metadata = store.set_with("a", "2", options).unwrap();

        assert_eq!(metadata.version, 2);
        assert_eq!(metadata.expires_at_millis, Some(START_MILLIS + 100));
    }

    #[test]
    fn empty_key_is_reported_before_any_precondition() {
        let mut store = new_manual_store();
        let options = WriteOptions::new().only_if_present().expected_version(1);

        let result = store.set_with("", "1", options);

        assert_eq!(result, Err(KvError::EmptyKey));
    }

    #[test]
    fn existing_key_is_reported_before_a_version_mismatch() {
        let mut store = new_manual_store();
        store.set("a", "1").unwrap();
        let options = WriteOptions::new().expected_version(9).only_if_absent();

        let result = store.set_with("a", "2", options);

        assert_eq!(result, Err(key_already_exists("a")));
    }

    #[test]
    fn missing_key_is_reported_before_a_version_mismatch() {
        let mut store = new_manual_store();
        let options = WriteOptions::new().expected_version(9).only_if_present();

        let result = store.set_with("a", "1", options);

        assert_eq!(result, Err(key_not_found("a")));
    }

    #[test]
    fn only_if_absent_with_an_expected_version_fails_on_an_absent_key() {
        let mut store = new_manual_store();
        let options = WriteOptions::new().only_if_absent().expected_version(1);

        let result = store.set_with("a", "1", options);

        assert_eq!(result, Err(version_mismatch("a", 1, None)));
    }

    #[test]
    fn contradictory_presence_preconditions_fail_for_live_and_absent_keys() {
        let mut store = new_manual_store();
        store.set("live", "1").unwrap();
        let options = WriteOptions::new().only_if_present().only_if_absent();

        let live_result = store.set_with("live", "2", options.clone());
        let absent_result = store.set_with("absent", "1", options);

        assert_eq!(live_result, Err(key_already_exists("live")));
        assert_eq!(absent_result, Err(key_not_found("absent")));
    }
}

#[test]
fn failed_writes_leave_the_live_entry_unchanged() {
    let mut store = new_manual_store();
    store
        .set_with("a", "1", WriteOptions::new().ttl_millis(100))
        .unwrap();
    let original_entry = store.get("a").unwrap().unwrap().clone();

    store
        .set_with(
            "a",
            "2",
            WriteOptions::new().only_if_absent().ttl_millis(500),
        )
        .unwrap_err();
    store
        .set_with(
            "a",
            "3",
            WriteOptions::new().expected_version(9).ttl_millis(500),
        )
        .unwrap_err();

    assert_eq!(store.get("a").unwrap(), Some(&original_entry));
    assert_eq!(store.len(), 1);
}

#[test]
fn preconditions_use_the_state_visible_in_the_active_transaction() {
    let mut store = new_manual_store();
    store.set("a", "1").unwrap();
    store.begin_transaction();
    store.delete("a").unwrap();

    let present_result = store.set_with("a", "2", WriteOptions::new().only_if_present());
    let absent_result = store.set_with("a", "2", WriteOptions::new().only_if_absent());

    assert_eq!(present_result, Err(key_not_found("a")));
    assert_eq!(absent_result.unwrap().version, 1);
}
