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
            Self::EmptyKey => write!(f, "key must not be empty"),
            Self::NoActiveTransaction => write!(f, "no active transaction"),
            Self::VersionMismatch {
                key,
                expected,
                actual: Some(actual_version),
            } => write!(
                f,
                "version mismatch for key '{key}': expected {expected}, found {actual_version}"
            ),
            Self::VersionMismatch {
                key,
                expected,
                actual: None,
            } => write!(
                f,
                "version mismatch for key '{key}': expected {expected}, but key does not exist"
            ),
            Self::KeyAlreadyExists { key } => write!(f, "key '{key}' already exists"),
            Self::KeyNotFound { key } => write!(f, "key '{key}' not found"),
        }
    }
}

impl Error for StoreError {}
