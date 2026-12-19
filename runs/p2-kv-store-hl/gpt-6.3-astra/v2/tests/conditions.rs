use p2_kv_store::*;

fn mismatch(actual: Option<u64>) -> Error {
    Error::VersionMismatch {
        key: "item".into(),
        expected: 42,
        actual,
    }
}

mod validation {
    use super::*;

    #[test]
    fn reject_empty_keys_before_checking_conditions() {
        let mut store = Store::with_clock(ManualClock::new(10));
        let options = WriteOptions {
            only_if_absent: true,
            only_if_present: true,
            expected_version: Some(42),
            ttl_ms: Some(0),
        };

        assert_eq!(store.get(""), Err(Error::EmptyKey));
        assert_eq!(store.put("", b"value"), Err(Error::EmptyKey));
        assert_eq!(
            store.put_with_options("", b"value", options),
            Err(Error::EmptyKey)
        );
        assert_eq!(store.delete(""), Err(Error::EmptyKey));
        assert_eq!(store.delete_if_version("", 42), Err(Error::EmptyKey));
    }

    #[test]
    fn describe_errors_with_relevant_details() {
        let cases: [(Error, &[&str]); 6] = [
            (Error::EmptyKey, &["key", "empty"]),
            (Error::NoActiveTransaction, &["transaction"]),
            (
                Error::KeyAlreadyExists { key: "item".into() },
                &["item", "exist"],
            ),
            (
                Error::KeyNotFound { key: "item".into() },
                &["item", "not found"],
            ),
            (mismatch(Some(17)), &["item", "version", "42", "17"]),
            (mismatch(None), &["item", "version", "42"]),
        ];

        for (error, details) in cases {
            let error: &dyn std::error::Error = &error;
            let message = error.to_string().to_lowercase();
            for detail in details {
                assert!(message.contains(detail), "{message:?} lacks {detail:?}");
            }
        }
    }
}

mod writes {
    use super::*;

    #[test]
    fn treat_missing_and_expired_keys_as_absent() {
        for expired in [false, true] {
            let mut store = Store::with_clock(ManualClock::new(10));
            if expired {
                let options = WriteOptions {
                    ttl_ms: Some(5),
                    ..Default::default()
                };
                store.put_with_options("item", b"old", options).unwrap();
                store.clock().advance(5);
            }

            let missing = || Error::KeyNotFound { key: "item".into() };
            for (only_if_absent, only_if_present, expected_version, error) in [
                (false, true, None, missing()),
                (true, true, Some(42), missing()),
                (false, false, Some(42), mismatch(None)),
                (true, false, Some(42), mismatch(None)),
            ] {
                let options = WriteOptions {
                    only_if_absent,
                    only_if_present,
                    expected_version,
                    ttl_ms: Some(100),
                };
                assert_eq!(store.put_with_options("item", b"bad", options), Err(error));
                assert_eq!(store.get("item").unwrap(), None);
            }

            let options = WriteOptions {
                only_if_absent: true,
                ttl_ms: Some(3),
                ..Default::default()
            };
            let result = store.put_with_options("item", b"new", options).unwrap();
            assert_eq!(result.version, 1);
            assert_eq!(result.expires_at_ms, Some(if expired { 18 } else { 13 }));
            assert_eq!(store.get("item").unwrap().unwrap().value, b"new");
        }
    }

    #[test]
    fn check_existence_before_version_and_preserve_live_entry_on_failure() {
        let mut store = Store::with_clock(ManualClock::new(10));
        let options = WriteOptions {
            ttl_ms: Some(5),
            ..Default::default()
        };
        store
            .put_with_options("item", b"original", options)
            .unwrap();
        let original = store.get("item").unwrap().cloned();

        let exists = || Error::KeyAlreadyExists { key: "item".into() };
        for (only_if_absent, only_if_present, expected_version, error) in [
            (true, false, None, exists()),
            (true, true, Some(42), exists()),
            (false, true, Some(42), mismatch(Some(1))),
            (false, false, Some(42), mismatch(Some(1))),
        ] {
            let options = WriteOptions {
                only_if_absent,
                only_if_present,
                expected_version,
                ttl_ms: Some(0),
            };
            assert_eq!(store.put_with_options("item", b"bad", options), Err(error));
            assert_eq!(store.get("item").unwrap(), original.as_ref());
        }
    }

    #[test]
    fn update_live_keys_with_individual_and_combined_conditions() {
        let mut store = Store::with_clock(ManualClock::new(10));
        store.put("item", b"first").unwrap();

        for (only_if_present, expected_version, version) in
            [(true, None, 2), (false, Some(2), 3), (true, Some(3), 4)]
        {
            let options = WriteOptions {
                only_if_present,
                expected_version,
                ttl_ms: Some(version),
                ..Default::default()
            };
            let result = store.put_with_options("item", b"next", options).unwrap();
            assert_eq!(result.version, version);
            assert_eq!(result.expires_at_ms, Some(10 + version));
            let entry = store.get("item").unwrap().unwrap();
            assert_eq!(entry.value, b"next");
            assert_eq!(entry.version, version);
            assert_eq!(entry.expires_at_ms, result.expires_at_ms);
        }
    }
}

mod deletes {
    use super::*;

    #[test]
    fn delete_only_the_matching_live_version() {
        let mut store = Store::with_clock(ManualClock::new(10));
        assert_eq!(store.delete_if_version("item", 42), Err(mismatch(None)));
        store.put("item", b"first").unwrap();
        store.put("item", b"second").unwrap();

        assert_eq!(store.delete_if_version("item", 42), Err(mismatch(Some(2))));
        assert_eq!(store.get("item").unwrap().unwrap().value, b"second");
        assert_eq!(store.delete_if_version("item", 2), Ok(true));
        assert_eq!(store.get("item").unwrap(), None);
    }

    #[test]
    fn reject_the_former_version_at_expiry() {
        let mut store = Store::with_clock(ManualClock::new(10));
        let options = WriteOptions {
            ttl_ms: Some(5),
            ..Default::default()
        };
        store.put_with_options("item", b"old", options).unwrap();
        store.clock().advance(5);

        assert_eq!(
            store.delete_if_version("item", 1),
            Err(Error::VersionMismatch {
                key: "item".into(),
                expected: 1,
                actual: None,
            })
        );
        assert_eq!(store.delete("item"), Ok(false));
    }
}
