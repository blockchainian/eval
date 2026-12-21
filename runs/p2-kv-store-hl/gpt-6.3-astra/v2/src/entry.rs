use crate::Error;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

impl Entry {
    pub(crate) fn is_live(&self, now: u64) -> bool {
        self.expires_at_ms.is_none_or(|deadline| now < deadline)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Metadata {
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

impl WriteOptions {
    pub(crate) fn check(&self, key: &str, actual: Option<u64>) -> Result<(), Error> {
        if self.only_if_absent && actual.is_some() {
            return Err(Error::KeyAlreadyExists(key.into()));
        }
        if self.only_if_present && actual.is_none() {
            return Err(Error::KeyNotFound(key.into()));
        }
        if let Some(expected) = self.expected_version {
            if actual != Some(expected) {
                return Err(Error::VersionMismatch {
                    key: key.into(),
                    expected,
                    actual,
                });
            }
        }

        Ok(())
    }
}
