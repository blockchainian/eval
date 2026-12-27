use std::fmt;

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum StoreError {
    EmptyKey,
    NoActiveTransaction,
    KeyAlreadyExists {
        key: String,
    },
    KeyNotFound {
        key: String,
    },
    VersionMismatch {
        key: String,
        expected: u64,
        actual: Option<u64>,
    },
}

impl fmt::Display for StoreError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyKey => f.write_str("key cannot be empty"),
            Self::NoActiveTransaction => f.write_str("no active transaction"),
            Self::KeyAlreadyExists { key } => write!(f, "key already exists: {key:?}"),
            Self::KeyNotFound { key } => write!(f, "key not found: {key:?}"),
            Self::VersionMismatch {
                key,
                expected,
                actual,
            } => {
                write!(f, "version mismatch for {key:?}: expected {expected}, ")?;
                match actual {
                    Some(version) => write!(f, "found {version}"),
                    None => f.write_str("key not found"),
                }
            }
        }
    }
}

impl std::error::Error for StoreError {}
