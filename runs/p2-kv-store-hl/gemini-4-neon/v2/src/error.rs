use std::error::Error;
use std::fmt;

/// Structured errors returned by KV store operations.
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
            KvError::EmptyKey => {
                write!(f, "key must not be empty")
            }
            KvError::NoActiveTransaction => {
                write!(f, "no active transaction")
            }
            KvError::VersionMismatch {
                key,
                expected,
                actual,
            } => {
                match actual {
                    Some(live_version) => {
                        write!(
                            f,
                            "version mismatch for key '{key}': expected {expected}, actual {live_version}"
                        )
                    }
                    None => {
                        write!(
                            f,
                            "version mismatch for key '{key}': expected {expected}, actual none"
                        )
                    }
                }
            }
            KvError::KeyAlreadyExists { key } => {
                write!(f, "key already exists: '{key}'")
            }
            KvError::KeyNotFound { key } => {
                write!(f, "key not found: '{key}'")
            }
        }
    }
}

impl Error for KvError {}
