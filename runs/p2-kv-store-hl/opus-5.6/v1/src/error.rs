use std::error::Error;
use std::fmt;

/// Reasons a store operation can fail. A failed operation never changes the store.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StoreError {
    EmptyKey,
    NoActiveTransaction,
    VersionMismatch {
        key: String,
        expected: u64,
        /// Version of the live entry, or `None` when the key has no live entry.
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
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyKey => write!(formatter, "key must not be empty"),
            Self::NoActiveTransaction => write!(formatter, "no active transaction"),
            Self::VersionMismatch {
                key,
                expected,
                actual: Some(actual),
            } => write!(
                formatter,
                "version mismatch for key {key:?}: expected {expected}, found {actual}"
            ),
            Self::VersionMismatch {
                key,
                expected,
                actual: None,
            } => write!(
                formatter,
                "version mismatch for key {key:?}: expected {expected}, but the key does not exist"
            ),
            Self::KeyAlreadyExists { key } => write!(formatter, "key already exists: {key:?}"),
            Self::KeyNotFound { key } => write!(formatter, "key not found: {key:?}"),
        }
    }
}

impl Error for StoreError {}
