use p2_kv_store::{KvError, KvStore, ManualClock, WriteOptions};

use crate::{store, value_of};

/// Visible state of `k` used to show failed operations change nothing.
fn snapshot(store: &KvStore<ManualClock>) -> (Option<(Vec<u8>, u64)>, usize) {
    let entry = store.get("k").unwrap().map(|entry| (entry.value.clone(), entry.version));
    (entry, store.len())
}

#[derive(Clone, Copy, Debug)]
enum State {
    Absent,
    Live,
    Expired,
}

/// A store whose key `k` is in `state`; a live `k` is at version 2.
fn store_with(state: State) -> KvStore<ManualClock> {
    let mut store = store();
    match state {
        State::Absent => {}
        State::Live => {
            store.put("k", b"old".to_vec()).unwrap();
            store.put("k", b"old".to_vec()).unwrap();
        }
        State::Expired => {
            let options = WriteOptions {
                ttl_ms: Some(5),
                ..WriteOptions::default()
            };
            store.put_with("k", b"old".to_vec(), options).unwrap();
            store.put_with("k", b"old".to_vec(), options).unwrap();
            store.clock().advance(5);
        }
    }
    store
}

fn missing(expected: u64) -> KvError {
    KvError::VersionMismatch {
        key: "k".into(),
        expected,
        actual: None,
    }
}

#[test]
fn preconditions_against_absent_live_and_expired_keys() {
    let if_absent = WriteOptions {
        only_if_absent: true,
        ..WriteOptions::default()
    };
    let if_present = WriteOptions {
        only_if_present: true,
        ..WriteOptions::default()
    };
    let expect = |version| WriteOptions {
        expected_version: Some(version),
        ..WriteOptions::default()
    };
    let exists = Err(KvError::KeyAlreadyExists { key: "k".into() });
    let not_found = Err(KvError::KeyNotFound { key: "k".into() });
    let mismatch = |expected, actual| {
        Err(KvError::VersionMismatch {
            key: "k".into(),
            expected,
            actual,
        })
    };

    let cases = [
        (State::Absent, if_absent, Ok(1)),
        (State::Live, if_absent, exists.clone()),
        (State::Expired, if_absent, Ok(1)),
        (State::Absent, if_present, not_found.clone()),
        (State::Live, if_present, Ok(3)),
        (State::Expired, if_present, not_found.clone()),
        (State::Absent, expect(1), mismatch(1, None)),
        (State::Live, expect(2), Ok(3)),
        (State::Live, expect(1), mismatch(1, Some(2))),
        (State::Expired, expect(2), mismatch(2, None)),
    ];

    for (state, options, expected) in cases {
        let mut store = store_with(state);
        let before = snapshot(&store);

        let result = store.put_with("k", b"new".to_vec(), options).map(|meta| meta.version);

        assert_eq!(result, expected, "{state:?} with {options:?}");
        if result.is_ok() {
            assert_eq!(value_of(&store, "k"), Some(b"new".to_vec()), "{state:?} with {options:?}");
        } else {
            assert_eq!(snapshot(&store), before, "{state:?} with {options:?}");
        }
    }
}

#[test]
fn combined_preconditions_follow_precedence() {
    let all = WriteOptions {
        only_if_absent: true,
        only_if_present: true,
        expected_version: Some(9),
        ..WriteOptions::default()
    };
    let present_and_version = WriteOptions {
        only_if_present: true,
        expected_version: Some(9),
        ..WriteOptions::default()
    };
    let absent_and_version = WriteOptions {
        only_if_absent: true,
        expected_version: Some(1),
        ..WriteOptions::default()
    };

    let cases = [
        (State::Live, all, Err(KvError::KeyAlreadyExists { key: "k".into() })),
        (State::Absent, all, Err(KvError::KeyNotFound { key: "k".into() })),
        (State::Expired, present_and_version, Err(KvError::KeyNotFound { key: "k".into() })),
        (
            State::Live,
            present_and_version,
            Err(KvError::VersionMismatch {
                key: "k".into(),
                expected: 9,
                actual: Some(2),
            }),
        ),
        (State::Absent, absent_and_version, Err(missing(1))),
    ];

    for (state, options, expected) in cases {
        let mut store = store_with(state);
        let before = snapshot(&store);

        let result = store.put_with("k", b"new".to_vec(), options).map(|meta| meta.version);

        assert_eq!(result, expected, "{state:?} with {options:?}");
        assert_eq!(snapshot(&store), before, "{state:?} with {options:?}");
    }
}

#[test]
fn successful_conditional_write_applies_ttl() {
    let mut store = store_with(State::Live);
    let options = WriteOptions {
        ttl_ms: Some(50),
        only_if_present: true,
        expected_version: Some(2),
        ..WriteOptions::default()
    };

    let meta = store.put_with("k", b"new".to_vec(), options).unwrap();

    assert_eq!((meta.version, meta.expires_at), (3, Some(crate::START_MS + 50)));
}

#[test]
fn delete_if_version_by_key_state() {
    let cases = [
        (State::Live, 2, Ok(true)),
        (
            State::Live,
            1,
            Err(KvError::VersionMismatch {
                key: "k".into(),
                expected: 1,
                actual: Some(2),
            }),
        ),
        (State::Absent, 1, Err(missing(1))),
        (State::Expired, 2, Err(missing(2))),
    ];

    for (state, expected_version, expected) in cases {
        let mut store = store_with(state);
        let before = snapshot(&store);

        let result = store.delete_if_version("k", expected_version);

        assert_eq!(result, expected, "{state:?} expecting v{expected_version}");
        if result.is_ok() {
            assert_eq!(store.get("k"), Ok(None));
        } else {
            assert_eq!(snapshot(&store), before, "{state:?} expecting v{expected_version}");
        }
    }
}
