use std::error::Error;
use std::fmt;

/// An invalid operation or an unmet precondition.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StoreError {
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

impl fmt::Display for StoreError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyKey => formatter.write_str("key must not be empty"),
            Self::NoActiveTransaction => formatter.write_str("no active transaction"),
            Self::VersionMismatch {
                key,
                expected,
                actual,
            } => {
                write!(
                    formatter,
                    "version mismatch for key {key:?}: expected {expected}, "
                )?;
                match actual {
                    Some(actual) => write!(formatter, "found {actual}"),
                    None => formatter.write_str("key is absent"),
                }
            }
            Self::KeyAlreadyExists { key } => write!(formatter, "key {key:?} already exists"),
            Self::KeyNotFound { key } => write!(formatter, "key {key:?} not found"),
        }
    }
}

impl Error for StoreError {}
