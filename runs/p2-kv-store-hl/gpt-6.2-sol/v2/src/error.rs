use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Error {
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

impl fmt::Display for Error {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyKey => write!(formatter, "key must not be empty"),
            Self::NoActiveTransaction => write!(formatter, "no active transaction"),
            Self::VersionMismatch {
                key,
                expected,
                actual: Some(actual),
            } => {
                write!(
                    formatter,
                    "version mismatch for key {key:?}: expected {expected}, found {actual}"
                )
            }
            Self::VersionMismatch {
                key,
                expected,
                actual: None,
            } => {
                write!(
                    formatter,
                    "version mismatch for key {key:?}: expected {expected}, but the key is absent"
                )
            }
            Self::KeyAlreadyExists { key } => write!(formatter, "key {key:?} already exists"),
            Self::KeyNotFound { key } => write!(formatter, "key {key:?} not found"),
        }
    }
}

impl std::error::Error for Error {}
