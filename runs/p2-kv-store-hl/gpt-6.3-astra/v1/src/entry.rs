use crate::StoreError;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

impl Entry {
    pub(crate) fn is_live(&self, now: u64) -> bool {
        !matches!(self.expires_at_ms, Some(end) if now >= end)
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub if_absent: bool,
    pub if_present: bool,
    pub expected_version: Option<u64>,
}

impl WriteOptions {
    pub(crate) fn check(&self, key: &str, actual: Option<u64>) -> Result<(), StoreError> {
        if self.if_absent && actual.is_some() {
            return Err(StoreError::KeyAlreadyExists { key: key.into() });
        }
        if self.if_present && actual.is_none() {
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
