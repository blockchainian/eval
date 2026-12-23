use std::error::Error;
use std::fmt;

/// Structured errors returned by [`crate::KvStore`] operations.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum KvError {
    /// An operation received an empty key (`""`).
    EmptyKey,
    /// A transaction commit or rollback was requested with no active transaction.
    NoActiveTransaction,
    /// A conditional write or delete failed because the live version did not match.
    VersionMismatch {
        key: String,
        expected: u64,
        actual: Option<u64>,
    },
    /// An only-if-absent write targeted a key that already has a live entry.
    KeyAlreadyExists { key: String },
    /// An only-if-present write targeted a key with no live entry.
    KeyNotFound { key: String },
}

impl fmt::Display for KvError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyKey => write!(formatter, "key must not be empty"),
            Self::NoActiveTransaction => write!(formatter, "no active transaction"),
            Self::VersionMismatch {
                key,
                expected,
                actual: Some(live_version),
            } => write!(
                formatter,
                "version mismatch for key '{key}': expected {expected}, found {live_version}"
            ),
            Self::VersionMismatch {
                key,
                expected,
                actual: None,
            } => write!(
                formatter,
                "version mismatch for key '{key}': expected {expected}, but key is absent"
            ),
            Self::KeyAlreadyExists { key } => {
                write!(formatter, "key '{key}' already exists")
            }
            Self::KeyNotFound { key } => {
                write!(formatter, "key '{key}' not found")
            }
        }
    }
}

impl Error for KvError {}
