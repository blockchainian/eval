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
            Self::EmptyKey => f.write_str("Key cannot be empty"),
            Self::NoActiveTransaction => f.write_str("No active transaction"),
            Self::VersionMismatch {
                key,
                expected,
                actual: Some(actual),
            } => write!(
                f,
                "Version mismatch for key {key:?}: expected {expected}, found {actual}"
            ),
            Self::VersionMismatch {
                key,
                expected,
                actual: None,
            } => write!(
                f,
                "Version mismatch for key {key:?}: expected {expected}, but the key is absent"
            ),
            Self::KeyAlreadyExists { key } => write!(f, "Key {key:?} already exists"),
            Self::KeyNotFound { key } => write!(f, "Key {key:?} was not found"),
        }
    }
}

impl std::error::Error for StoreError {}
