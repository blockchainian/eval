use std::error::Error;
use std::fmt;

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
                actual,
            } => match actual {
                Some(actual_version) => write!(
                    f,
                    "version mismatch for key '{key}': expected {expected}, actual {actual_version}"
                ),
                None => write!(
                    f,
                    "version mismatch for key '{key}': expected {expected}, actual none"
                ),
            },
            Self::KeyAlreadyExists { key } => write!(f, "key already exists: '{key}'"),
            Self::KeyNotFound { key } => write!(f, "key not found: '{key}'"),
        }
    }
}

impl Error for KvError {}

pub type KvResult<T> = Result<T, KvError>;
