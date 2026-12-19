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
            Self::EmptyKey => write!(f, "key cannot be empty"),
            Self::NoActiveTransaction => write!(f, "no active transaction"),
            Self::KeyAlreadyExists { key } => write!(f, "key '{key}' already exists"),
            Self::KeyNotFound { key } => write!(f, "key '{key}' not found"),
            Self::VersionMismatch {
                key,
                expected,
                actual,
            } => {
                write!(f, "version mismatch for key '{key}': expected {expected}, ")?;
                match actual {
                    Some(version) => write!(f, "found {version}"),
                    None => write!(f, "key not found"),
                }
            }
        }
    }
}

impl std::error::Error for StoreError {}
