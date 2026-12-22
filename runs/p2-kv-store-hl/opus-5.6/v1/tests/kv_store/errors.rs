use std::error::Error;

use p2_kv_store::StoreError;

#[test]
fn messages_are_human_readable() {
    let cases = [
        (StoreError::EmptyKey, "key must not be empty"),
        (StoreError::NoActiveTransaction, "no active transaction"),
        (
            StoreError::VersionMismatch {
                key: "user".to_owned(),
                expected: 3,
                actual: Some(5),
            },
            "version mismatch for key \"user\": expected 3, found 5",
        ),
        (
            StoreError::VersionMismatch {
                key: "user".to_owned(),
                expected: 3,
                actual: None,
            },
            "version mismatch for key \"user\": expected 3, but the key does not exist",
        ),
        (
            StoreError::KeyAlreadyExists {
                key: "user".to_owned(),
            },
            "key already exists: \"user\"",
        ),
        (
            StoreError::KeyNotFound {
                key: "user".to_owned(),
            },
            "key not found: \"user\"",
        ),
    ];

    for (error, expected_message) in cases {
        let standard_error: Box<dyn Error> = Box::new(error);
        assert_eq!(standard_error.to_string(), expected_message);
    }
}
