use std::error::Error;
use std::fmt;

/// Failure of a store operation.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum KvError {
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
                "version mismatch for key {key:?}: expected {expected}, found {actual}"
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

impl Error for KvError {}
