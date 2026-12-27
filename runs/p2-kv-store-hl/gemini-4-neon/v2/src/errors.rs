use std::error::Error;
use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum KvError {
    EmptyKey,
    NoActiveTransaction,
    VersionMismatch {
        key: String,
        expected_version: u64,
        actual_version: Option<u64>,
    },
    KeyAlreadyExists {
        key: String,
    },
    KeyNotFound {
        key: String,
    },
}

impl fmt::Display for KvError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            KvError::EmptyKey => write!(formatter, "key must not be empty"),
            KvError::NoActiveTransaction => write!(formatter, "no active transaction"),
            KvError::VersionMismatch {
                key,
                expected_version,
                actual_version,
            } => match actual_version {
                Some(live_version) => write!(
                    formatter,
                    "version mismatch for key '{key}': expected {expected_version}, found {live_version}"
                ),
                None => write!(
                    formatter,
                    "version mismatch for key '{key}': expected {expected_version}, key not found"
                ),
            },
            KvError::KeyAlreadyExists { key } => {
                write!(formatter, "key '{key}' already exists")
            }
            KvError::KeyNotFound { key } => {
                write!(formatter, "key '{key}' not found")
            }
        }
    }
}

impl Error for KvError {}
