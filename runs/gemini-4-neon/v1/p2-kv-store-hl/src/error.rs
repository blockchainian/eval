use std::fmt;

/// Errors returned by key-value store operations.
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
            KvError::EmptyKey => write!(f, "key must not be empty"),
            KvError::NoActiveTransaction => write!(f, "no active transaction"),
            KvError::VersionMismatch {
                key,
                expected,
                actual: Some(v),
            } => write!(
                f,
                "version mismatch for key '{key}': expected version {expected}, found {v}"
            ),
            KvError::VersionMismatch {
                key,
                expected,
                actual: None,
            } => write!(
                f,
                "version mismatch for key '{key}': expected version {expected}, but key is absent"
            ),
            KvError::KeyAlreadyExists { key } => write!(f, "key '{key}' already exists"),
            KvError::KeyNotFound { key } => write!(f, "key '{key}' not found"),
        }
    }
}

impl std::error::Error for KvError {}
