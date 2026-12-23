use std::error::Error;

use p2_kv_store::KvError;

#[test]
fn messages_describe_the_failure() {
    let expected_messages = [
        (KvError::EmptyKey, "key must not be empty"),
        (KvError::NoActiveTransaction, "no active transaction"),
        (
            KvError::VersionMismatch {
                key: "user:1".to_owned(),
                expected: 3,
                actual: Some(5),
            },
            "version mismatch for key \"user:1\": expected 3, found 5",
        ),
        (
            KvError::VersionMismatch {
                key: "user:1".to_owned(),
                expected: 3,
                actual: None,
            },
            "version mismatch for key \"user:1\": expected 3, but the key does not exist",
        ),
        (
            KvError::KeyAlreadyExists {
                key: "user:1".to_owned(),
            },
            "key already exists: \"user:1\"",
        ),
        (
            KvError::KeyNotFound {
                key: "user:1".to_owned(),
            },
            "key not found: \"user:1\"",
        ),
    ];

    for (error, expected_message) in expected_messages {
        assert_eq!(error.to_string(), expected_message);
    }
}

#[test]
fn errors_convert_to_standard_boxed_errors() {
    let boxed_error: Box<dyn Error> = KvError::EmptyKey.into();

    assert_eq!(
        boxed_error.downcast_ref::<KvError>(),
        Some(&KvError::EmptyKey)
    );
}
