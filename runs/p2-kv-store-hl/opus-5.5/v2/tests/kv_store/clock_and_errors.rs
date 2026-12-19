use std::time::{SystemTime, UNIX_EPOCH};

use p2_kv_store::{Clock, KvError, KvStore, ManualClock, SystemClock};

#[test]
fn system_clock_reports_current_epoch_millis() {
    let before = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis() as u64;
    let store = KvStore::new();
    let now = store.now();
    let after = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis() as u64;

    assert!(before <= now && now <= after, "{before} <= {now} <= {after}");
    assert!(SystemClock.now_ms() >= now);
}

#[test]
fn manual_clock_initializes_advances_and_sets() {
    let clock = ManualClock::new(42);
    assert_eq!(clock.now_ms(), 42);

    clock.advance(8);
    assert_eq!(clock.now_ms(), 50);

    clock.set(7);
    assert_eq!(clock.now_ms(), 7);

    clock.advance(u64::MAX);
    assert_eq!(clock.now_ms(), u64::MAX);
}

#[test]
fn errors_format_as_readable_messages() {
    let cases = [
        (KvError::EmptyKey, "key must not be empty"),
        (KvError::NoActiveTransaction, "no active transaction"),
        (
            KvError::VersionMismatch {
                key: "k".into(),
                expected: 3,
                actual: Some(2),
            },
            "version mismatch for key \"k\": expected 3, found 2",
        ),
        (
            KvError::VersionMismatch {
                key: "k".into(),
                expected: 3,
                actual: None,
            },
            "version mismatch for key \"k\": expected 3, but key is absent",
        ),
        (KvError::KeyAlreadyExists { key: "k".into() }, "key \"k\" already exists"),
        (KvError::KeyNotFound { key: "k".into() }, "key \"k\" not found"),
    ];

    for (error, message) in cases {
        assert_eq!(error.to_string(), message);
    }
}

#[test]
fn errors_are_std_errors() {
    let error: Box<dyn std::error::Error> = Box::new(KvError::EmptyKey);

    assert_eq!(error.to_string(), "key must not be empty");
}
