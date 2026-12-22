use std::error::Error;

use p2_kv_store::KvError;

#[test]
fn format_as_readable_messages() {
    let key = "user:1".to_owned();
    let expected_messages = [
        (KvError::EmptyKey, "key must not be empty"),
        (KvError::NoActiveTransaction, "no active transaction"),
        (
            KvError::VersionMismatch {
                key: key.clone(),
                expected: 3,
                actual: Some(5),
            },
            r#"version mismatch for key "user:1": expected 3, found 5"#,
        ),
        (
            KvError::VersionMismatch {
                key: key.clone(),
                expected: 3,
                actual: None,
            },
            r#"version mismatch for key "user:1": expected 3, but the key does not exist"#,
        ),
        (
            KvError::KeyAlreadyExists { key: key.clone() },
            r#"key already exists: "user:1""#,
        ),
        (KvError::KeyNotFound { key }, r#"key not found: "user:1""#),
    ];

    for (error, expected_message) in expected_messages {
        let standard_error: Box<dyn Error> = Box::new(error);
        assert_eq!(standard_error.to_string(), expected_message);
    }
}
