use std::error::Error;
use std::fmt;

/// Reasons a store operation can fail.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StoreError {
    EmptyKey,
    NoActiveTransaction,
    VersionMismatch {
        key: String,
        expected: u64,
        /// Version of the live entry, or `None` if there is none.
        actual: Option<u64>,
    },
    KeyExists {
        key: String,
    },
    KeyNotFound {
        key: String,
    },
}

impl fmt::Display for StoreError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            StoreError::EmptyKey => write!(formatter, "key must not be empty"),
            StoreError::NoActiveTransaction => write!(formatter, "no active transaction"),
            StoreError::VersionMismatch {
                key,
                expected,
                actual: Some(actual),
            } => write!(
                formatter,
                "version mismatch for key {key:?}: expected {expected}, found {actual}"
            ),
            StoreError::VersionMismatch {
                key,
                expected,
                actual: None,
            } => write!(
                formatter,
                "version mismatch for key {key:?}: expected {expected}, but the key does not exist"
            ),
            StoreError::KeyExists { key } => write!(formatter, "key {key:?} already exists"),
            StoreError::KeyNotFound { key } => write!(formatter, "key {key:?} not found"),
        }
    }
}

impl Error for StoreError {}
