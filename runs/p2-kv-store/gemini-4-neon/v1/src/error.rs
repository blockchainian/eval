use std::error::Error;
use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StoreError {
    EmptyKey,
    NoActiveTransaction,
    VersionMismatch {
        key: String,
        expected: u64,
        actual: Option<u64>,
    },
    KeyAlreadyExists {
        key: String,
    },
    KeyNotFound {
        key: String,
    },
}

impl fmt::Display for StoreError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            StoreError::EmptyKey => write!(f, "key must not be empty"),
            StoreError::NoActiveTransaction => write!(f, "no active transaction"),
            StoreError::VersionMismatch {
                key,
                expected,
                actual,
            } => match actual {
                Some(actual_version) => write!(
                    f,
                    "version mismatch for key '{}': expected {}, got {}",
                    key, expected, actual_version
                ),
                None => write!(
                    f,
                    "version mismatch for key '{}': expected {}, but key does not exist",
                    key, expected
                ),
            },
            StoreError::KeyAlreadyExists { key } => {
                write!(f, "key '{}' already exists", key)
            }
            StoreError::KeyNotFound { key } => {
                write!(f, "key '{}' not found", key)
            }
        }
    }
}

impl Error for StoreError {}
