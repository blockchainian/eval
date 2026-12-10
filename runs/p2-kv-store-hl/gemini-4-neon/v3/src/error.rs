use std::error::Error;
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
            Self::EmptyKey => {
                write!(f, "key must not be empty")
            }
            Self::NoActiveTransaction => {
                write!(f, "no active transaction")
            }
            Self::VersionMismatch {
                key,
                expected,
                actual,
            } => match actual {
                Some(actual_version) => {
                    write!(
                        f,
                        "version mismatch for key '{key}': expected {expected}, actual {actual_version}"
                    )
                }
                None => {
                    write!(
                        f,
                        "version mismatch for key '{key}': expected {expected}, actual none (key absent)"
                    )
                }
            },
            Self::KeyAlreadyExists { key } => {
                write!(f, "key already exists: '{key}'")
            }
            Self::KeyNotFound { key } => {
                write!(f, "key not found: '{key}'")
            }
        }
    }
}

impl Error for KvError {}

#[cfg(test)]
mod tests {
    use super::KvError;
    use std::error::Error;

    mod display {
        use super::*;

        #[test]
        fn formats_simple_variants() {
            let empty_msg = KvError::EmptyKey.to_string();
            let tx_msg = KvError::NoActiveTransaction.to_string();

            assert!(!empty_msg.is_empty());
            assert!(!tx_msg.is_empty());
        }

        #[test]
        fn formats_version_mismatch_with_present_and_absent_actual() {
            let present = KvError::VersionMismatch {
                key: "user:1".to_string(),
                expected: 2,
                actual: Some(5),
            }
            .to_string();

            let absent = KvError::VersionMismatch {
                key: "user:2".to_string(),
                expected: 1,
                actual: None,
            }
            .to_string();

            assert!(present.contains("user:1"));
            assert!(present.contains('2'));
            assert!(present.contains('5'));

            assert!(absent.contains("user:2"));
            assert!(absent.contains('1'));
            assert!(absent.contains("none") || absent.contains("absent"));
        }

        #[test]
        fn formats_key_errors_with_key_name() {
            let exists = KvError::KeyAlreadyExists {
                key: "alpha".to_string(),
            }
            .to_string();

            let missing = KvError::KeyNotFound {
                key: "beta".to_string(),
            }
            .to_string();

            assert!(exists.contains("alpha"));
            assert!(missing.contains("beta"));
        }
    }

    mod error_trait {
        use super::*;

        #[test]
        fn implements_std_error() {
            let err: Box<dyn Error> = Box::new(KvError::EmptyKey);

            assert!(!err.to_string().is_empty());
        }
    }
}
