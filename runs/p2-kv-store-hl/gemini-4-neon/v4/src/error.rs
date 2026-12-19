use std::error::Error;
use std::fmt;

/// Errors returned by `KvStore` operations.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum KvError {
    /// An empty key (`""`) was supplied where a non-empty key is required.
    EmptyKey,
    /// Commit or rollback was called with no active transaction.
    NoActiveTransaction,
    /// A conditional write or delete observed a different version than expected.
    VersionMismatch {
        key: String,
        expected: u64,
        actual: Option<u64>,
    },
    /// A write with `only_if_absent` targeted a key that already has a live entry.
    KeyAlreadyExists { key: String },
    /// A write with `only_if_present` targeted a key with no live entry.
    KeyNotFound { key: String },
}

impl fmt::Display for KvError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            KvError::EmptyKey => write!(f, "key must not be empty"),
            KvError::NoActiveTransaction => write!(f, "no active transaction"),
            KvError::VersionMismatch {
                key,
                expected,
                actual: Some(actual),
            } => write!(
                f,
                "version mismatch for key '{key}': expected {expected}, found {actual}"
            ),
            KvError::VersionMismatch {
                key,
                expected,
                actual: None,
            } => write!(
                f,
                "version mismatch for key '{key}': expected {expected}, key does not exist"
            ),
            KvError::KeyAlreadyExists { key } => write!(f, "key already exists: '{key}'"),
            KvError::KeyNotFound { key } => write!(f, "key not found: '{key}'"),
        }
    }
}

impl Error for KvError {}
