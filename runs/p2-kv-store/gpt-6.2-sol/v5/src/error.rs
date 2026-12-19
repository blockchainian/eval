use std::fmt;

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
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyKey => f.write_str("key must not be empty"),
            Self::NoActiveTransaction => f.write_str("no active transaction"),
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
                "version mismatch for key {key:?}: expected {expected}, but the key is absent"
            ),
            Self::KeyAlreadyExists { key } => write!(f, "key {key:?} already exists"),
            Self::KeyNotFound { key } => write!(f, "key {key:?} was not found"),
        }
    }
}

impl std::error::Error for StoreError {}
