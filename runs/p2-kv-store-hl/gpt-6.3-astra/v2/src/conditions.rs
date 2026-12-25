use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq)]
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
            Self::KeyAlreadyExists { key } => write!(f, "key {key:?} already exists"),
            Self::KeyNotFound { key } => write!(f, "key {key:?} not found"),
            Self::VersionMismatch {
                key,
                expected,
                actual,
            } => {
                write!(f, "version mismatch for key {key:?}: expected {expected}, ")?;
                match actual {
                    Some(version) => write!(f, "found {version}"),
                    None => f.write_str("key absent"),
                }
            }
        }
    }
}

impl std::error::Error for StoreError {}

pub(crate) fn validate_key(key: &str) -> Result<(), StoreError> {
    if key.is_empty() {
        return Err(StoreError::EmptyKey);
    }
    Ok(())
}

#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

impl WriteOptions {
    pub(crate) fn check(&self, key: &str, actual: Option<u64>) -> Result<(), StoreError> {
        if self.only_if_absent && actual.is_some() {
            return Err(StoreError::KeyAlreadyExists { key: key.into() });
        }
        if self.only_if_present && actual.is_none() {
            return Err(StoreError::KeyNotFound { key: key.into() });
        }
        if let Some(expected) = self.expected_version {
            if actual != Some(expected) {
                return Err(StoreError::VersionMismatch {
                    key: key.into(),
                    expected,
                    actual,
                });
            }
        }
        Ok(())
    }
}
