//! Errors returned by store operations.

use std::error::Error;
use std::fmt;

/// Reason a store operation was rejected.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StoreError {
    /// The key was the empty string.
    EmptyKey,
    /// `commit` or `rollback` was called without an open transaction.
    NoActiveTransaction,
    /// The live version of `key` differs from the expected one.
    VersionMismatch {
        key: String,
        expected: u64,
        /// Live version, or `None` if the key does not exist.
        actual: Option<u64>,
    },
    /// The key was required to be absent but is live.
    KeyAlreadyExists { key: String },
    /// The key was required to be live but is absent.
    KeyNotFound { key: String },
}

impl fmt::Display for StoreError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyKey => write!(f, "key must not be empty"),
            Self::NoActiveTransaction => write!(f, "no active transaction"),
            Self::VersionMismatch {
                key,
                expected,
                actual: Some(actual),
            } => write!(
                f,
                "version mismatch for key {key:?}: expected {expected}, but found {actual}"
            ),
            Self::VersionMismatch {
                key,
                expected,
                actual: None,
            } => write!(
                f,
                "version mismatch for key {key:?}: expected {expected}, but the key does not exist"
            ),
            Self::KeyAlreadyExists { key } => write!(f, "key {key:?} already exists"),
            Self::KeyNotFound { key } => write!(f, "key {key:?} not found"),
        }
    }
}

impl Error for StoreError {}
