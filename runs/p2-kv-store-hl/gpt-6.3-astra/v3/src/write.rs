use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Error {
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

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::EmptyKey => write!(f, "key cannot be empty"),
            Self::NoActiveTransaction => write!(f, "no active transaction"),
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
                    None => write!(f, "key not found"),
                }
            }
        }
    }
}

impl std::error::Error for Error {}

#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Metadata {
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

pub(crate) fn check_version(key: &str, expected: u64, actual: Option<u64>) -> Result<(), Error> {
    if actual != Some(expected) {
        return Err(Error::VersionMismatch {
            key: key.to_owned(),
            expected,
            actual,
        });
    }
    Ok(())
}

impl WriteOptions {
    pub(crate) fn prepare(
        self,
        key: &str,
        current: Option<u64>,
        now: u64,
    ) -> Result<Metadata, Error> {
        if self.only_if_absent && current.is_some() {
            return Err(Error::KeyAlreadyExists {
                key: key.to_owned(),
            });
        }
        if self.only_if_present && current.is_none() {
            return Err(Error::KeyNotFound {
                key: key.to_owned(),
            });
        }
        if let Some(expected) = self.expected_version {
            check_version(key, expected, current)?;
        }

        Ok(Metadata {
            version: current.unwrap_or(0) + 1,
            expires_at_ms: self.ttl_ms.map(|ttl| now.saturating_add(ttl)),
        })
    }
}
