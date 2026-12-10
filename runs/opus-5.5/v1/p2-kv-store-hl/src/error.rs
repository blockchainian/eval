//! Errors reported by store operations.

use std::fmt;

/// An error returned by a store operation.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum KvError {
    /// The key was the empty string.
    EmptyKey,
    /// Commit or rollback was called with no active transaction.
    NoActiveTransaction,
    /// The expected version did not match the live version.
    VersionMismatch {
        key: String,
        expected: u64,
        /// The live version, or `None` if no live entry exists.
        actual: Option<u64>,
    },
    /// An only-if-absent write found a live entry.
    KeyAlreadyExists { key: String },
    /// An only-if-present write found no live entry.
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
                "version mismatch for key {key:?}: expected {expected}, found {actual}"
            ),
            KvError::VersionMismatch {
                key,
                expected,
                actual: None,
            } => write!(
                f,
                "version mismatch for key {key:?}: expected {expected}, but key is absent"
            ),
            KvError::KeyAlreadyExists { key } => write!(f, "key {key:?} already exists"),
            KvError::KeyNotFound { key } => write!(f, "key {key:?} not found"),
        }
    }
}

impl std::error::Error for KvError {}
