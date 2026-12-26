use std::error::Error;
use std::time::{SystemTime, UNIX_EPOCH};

use p2_kv_store::{Clock, KvError, KvStore, ManualClock, SystemClock, WriteOptions};

fn read_unix_millis() -> u64 {
    let elapsed = SystemTime::now().duration_since(UNIX_EPOCH).unwrap();
    u64::try_from(elapsed.as_millis()).unwrap()
}

#[test]
fn system_clock_reports_unix_epoch_milliseconds() {
    let millis_before = read_unix_millis();

    let clock_millis = SystemClock.now_millis();

    let millis_after = read_unix_millis();
    assert!((millis_before..=millis_after).contains(&clock_millis));
}

#[test]
fn default_store_expires_entries_using_the_system_clock() {
    let mut store = KvStore::new();
    let one_hour_millis = 3_600_000;
    let millis_before = read_unix_millis();

    let metadata = store
        .set_with(
            "session",
            "1",
            WriteOptions::new().ttl_millis(one_hour_millis),
        )
        .unwrap();

    assert!(metadata.expires_at_millis.unwrap() >= millis_before + one_hour_millis);
    assert!(store.get("session").unwrap().is_some());
}

#[test]
fn manual_clock_can_be_set_and_advanced() {
    let clock = ManualClock::new(100);
    assert_eq!(clock.now_millis(), 100);

    clock.advance(50);
    assert_eq!(clock.now_millis(), 150);

    clock.set(20);
    assert_eq!(clock.now_millis(), 20);
}

#[test]
fn manual_clock_advance_saturates_on_overflow() {
    let clock = ManualClock::new(u64::MAX - 1);

    clock.advance(10);

    assert_eq!(clock.now_millis(), u64::MAX);
}

#[test]
fn error_messages_include_their_context() {
    let cases = [
        (
            KvError::VersionMismatch {
                key: "user:1".to_string(),
                expected: 37,
                actual: Some(42),
            },
            vec!["user:1", "37", "42"],
        ),
        (
            KvError::VersionMismatch {
                key: "user:2".to_string(),
                expected: 37,
                actual: None,
            },
            vec!["user:2", "37"],
        ),
        (
            KvError::KeyAlreadyExists {
                key: "user:3".to_string(),
            },
            vec!["user:3"],
        ),
        (
            KvError::KeyNotFound {
                key: "user:4".to_string(),
            },
            vec!["user:4"],
        ),
        (KvError::EmptyKey, vec!["key"]),
        (KvError::NoActiveTransaction, vec!["transaction"]),
    ];

    for (error, expected_fragments) in cases {
        let boxed_error: Box<dyn Error> = Box::new(error);
        let message = boxed_error.to_string();

        for fragment in expected_fragments {
            assert!(
                message.contains(fragment),
                "{message:?} should contain {fragment:?}"
            );
        }
    }
}
