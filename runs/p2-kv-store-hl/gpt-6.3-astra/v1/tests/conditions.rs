use p2_kv_store::{KvStore, ManualClock, StoreError, WriteOptions};

#[test]
fn reject_empty_keys_before_evaluating_preconditions() {
    let mut store = KvStore::with_clock(ManualClock::new(100));
    let options = WriteOptions {
        if_present: true,
        if_absent: true,
        expected_version: Some(1),
        ttl_ms: Some(10),
    };

    assert_eq!(store.get(""), Err(StoreError::EmptyKey));
    assert_eq!(store.put("", vec![]), Err(StoreError::EmptyKey));
    assert_eq!(
        store.put_with_options("", vec![1], options),
        Err(StoreError::EmptyKey)
    );
    assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
    assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    assert!(store.is_empty());
}

mod writes {
    use super::*;

    #[test]
    fn enforce_each_existence_flag_without_a_version() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        let create = || WriteOptions {
            if_absent: true,
            ..Default::default()
        };
        let update = || WriteOptions {
            if_present: true,
            ..Default::default()
        };

        assert_eq!(
            store.put_with_options("k", vec![0], update()),
            Err(StoreError::KeyNotFound { key: "k".into() })
        );
        let first = store.put_with_options("k", vec![1], create()).unwrap();
        assert_eq!(
            store.put_with_options("k", vec![2], create()),
            Err(StoreError::KeyAlreadyExists { key: "k".into() })
        );
        assert_eq!(store.get("k").unwrap(), Some(first));

        let second = store.put_with_options("k", vec![3], update()).unwrap();
        assert_eq!(second.version, 2);
        assert_eq!(second.value, vec![3]);
    }

    #[test]
    fn check_existence_before_version_and_preserve_live_entry_on_failure() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        let original = store.put("k", vec![1]).unwrap();

        for (if_absent, expected_error) in [
            (true, StoreError::KeyAlreadyExists { key: "k".into() }),
            (
                false,
                StoreError::VersionMismatch {
                    key: "k".into(),
                    expected: 2,
                    actual: Some(1),
                },
            ),
        ] {
            let options = WriteOptions {
                if_absent,
                if_present: true,
                expected_version: Some(2),
                ttl_ms: Some(0),
            };

            assert_eq!(
                store.put_with_options("k", vec![2], options),
                Err(expected_error)
            );
            assert_eq!(store.get("k").unwrap().as_ref(), Some(&original));
        }

        let options = WriteOptions {
            if_present: true,
            expected_version: Some(1),
            ttl_ms: Some(5),
            ..Default::default()
        };
        let updated = store.put_with_options("k", vec![3], options).unwrap();

        assert_eq!(updated.version, 2);
        assert_eq!(updated.value, vec![3]);
        assert_eq!(updated.expires_at_ms, Some(105));
        assert_eq!(store.get("k").unwrap(), Some(updated));
        store.clock().advance_ms(5);
        assert_eq!(store.get("k").unwrap(), None);
    }

    #[test]
    fn treat_missing_and_expired_keys_as_absent() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        let expiring = WriteOptions {
            ttl_ms: Some(10),
            ..Default::default()
        };
        store.put_with_options("old", vec![1], expiring).unwrap();
        store.clock().advance_ms(10);

        for key in ["new", "old"] {
            for (if_present, expected_error) in [
                (true, StoreError::KeyNotFound { key: key.into() }),
                (
                    false,
                    StoreError::VersionMismatch {
                        key: key.into(),
                        expected: 1,
                        actual: None,
                    },
                ),
            ] {
                let options = WriteOptions {
                    if_absent: true,
                    if_present,
                    expected_version: Some(1),
                    ..Default::default()
                };

                assert_eq!(
                    store.put_with_options(key, vec![2], options),
                    Err(expected_error)
                );
                assert_eq!(store.get(key).unwrap(), None);
            }

            let options = WriteOptions {
                if_absent: true,
                ttl_ms: Some(20),
                ..Default::default()
            };
            let created = store.put_with_options(key, vec![3], options).unwrap();

            assert_eq!(created.version, 1);
            assert_eq!(created.expires_at_ms, Some(130));
            assert_eq!(store.get(key).unwrap(), Some(created));
        }
    }

    #[test]
    fn check_versions_against_the_innermost_visible_state() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        let base = store.put("k", vec![0]).unwrap();
        store.begin();
        store.put("k", vec![1]).unwrap();
        store.begin();

        let options = WriteOptions {
            expected_version: Some(2),
            ..Default::default()
        };
        let updated = store.put_with_options("k", vec![2], options).unwrap();
        assert_eq!(updated.version, 3);
        assert_eq!(store.delete_if_version("k", 3), Ok(true));

        let options = WriteOptions {
            if_absent: true,
            ..Default::default()
        };
        let recreated = store.put_with_options("k", vec![3], options).unwrap();
        assert_eq!(recreated.version, 1);

        store.rollback().unwrap();
        assert_eq!(store.get("k").unwrap().unwrap().version, 2);
        store.rollback().unwrap();
        assert_eq!(store.get("k").unwrap(), Some(base));
    }
}

mod deletes {
    use super::*;

    #[test]
    fn remove_only_the_requested_live_version() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        store.put("k", vec![1]).unwrap();
        let entry = store.put("k", vec![2]).unwrap();

        assert_eq!(
            store.delete_if_version("k", 1),
            Err(StoreError::VersionMismatch {
                key: "k".into(),
                expected: 1,
                actual: Some(2),
            })
        );
        assert_eq!(store.get("k").unwrap(), Some(entry));
        assert_eq!(store.delete_if_version("k", 2), Ok(true));
        assert!(store.is_empty());
    }

    #[test]
    fn report_no_live_version_for_absent_and_expired_keys() {
        let mut store = KvStore::with_clock(ManualClock::new(100));
        let options = WriteOptions {
            ttl_ms: Some(1),
            ..Default::default()
        };
        store.put_with_options("old", vec![1], options).unwrap();
        store.clock().advance_ms(1);

        for key in ["missing", "old"] {
            assert_eq!(
                store.delete_if_version(key, 1),
                Err(StoreError::VersionMismatch {
                    key: key.into(),
                    expected: 1,
                    actual: None,
                })
            );
            assert_eq!(store.delete(key), Ok(false));
        }
    }
}
