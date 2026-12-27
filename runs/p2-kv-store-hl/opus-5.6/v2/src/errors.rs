use std::error::Error;
use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum KvError {
    EmptyKey,
    NoActiveTransaction,
    VersionMismatch {
        key: String,
        expected_version: u64,
        /// `None` when the key has no live entry.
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
            Self::EmptyKey => write!(formatter, "key must not be empty"),
            Self::NoActiveTransaction => write!(formatter, "no active transaction"),
            Self::VersionMismatch {
                key,
                expected_version,
                actual_version: Some(actual_version),
            } => write!(
                formatter,
                "version mismatch for key {key:?}: expected {expected_version}, found {actual_version}"
            ),
            Self::VersionMismatch {
                key,
                expected_version,
                actual_version: None,
            } => write!(
                formatter,
                "version mismatch for key {key:?}: expected {expected_version}, but the key does not exist"
            ),
            Self::KeyAlreadyExists { key } => write!(formatter, "key already exists: {key:?}"),
            Self::KeyNotFound { key } => write!(formatter, "key not found: {key:?}"),
        }
    }
}

impl Error for KvError {}
