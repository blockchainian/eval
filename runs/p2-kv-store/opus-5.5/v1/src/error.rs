//! Errors returned by store operations.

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
                actual: Some(actual),
            } => write!(
                f,
                "version mismatch for key '{key}': expected {expected}, found {actual}"
            ),
            StoreError::VersionMismatch {
                key,
                expected,
                actual: None,
            } => write!(
                f,
                "version mismatch for key '{key}': expected {expected}, but the key does not exist"
            ),
            StoreError::KeyAlreadyExists { key } => write!(f, "key '{key}' already exists"),
            StoreError::KeyNotFound { key } => write!(f, "key '{key}' not found"),
        }
    }
}

impl std::error::Error for StoreError {}
