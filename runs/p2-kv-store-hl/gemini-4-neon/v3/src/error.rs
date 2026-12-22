use std::error::Error;
use std::fmt;

/// Errors returned by `KvStore` operations.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum KvError {
    /// A point operation received an empty key.
    EmptyKey,
    /// A transaction commit or rollback was attempted with no active transaction.
    NoActiveTransaction,
    /// A conditional write or delete observed a different live version than expected.
    VersionMismatch {
        key: String,
        expected: u64,
        actual: Option<u64>,
    },
    /// A write with `only_if_absent` targeted a key that currently has a live entry.
    KeyAlreadyExists { key: String },
    /// A write with `only_if_present` targeted a key with no live entry.
    KeyNotFound { key: String },
}

impl fmt::Display for KvError {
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
                "version mismatch for key '{key}': expected {expected}, found {actual}"
            ),
            Self::VersionMismatch {
                key,
                expected,
                actual: None,
            } => write!(
                f,
                "version mismatch for key '{key}': expected {expected}, key not found"
            ),
            Self::KeyAlreadyExists { key } => write!(f, "key already exists: '{key}'"),
            Self::KeyNotFound { key } => write!(f, "key not found: '{key}'"),
        }
    }
}

impl Error for KvError {}
