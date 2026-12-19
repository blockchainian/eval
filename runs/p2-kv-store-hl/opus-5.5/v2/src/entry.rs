use crate::error::KvError;

/// A live key-value entry.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at: Option<u64>,
}

impl Entry {
    pub fn meta(&self) -> EntryMeta {
        EntryMeta {
            version: self.version,
            expires_at: self.expires_at,
        }
    }

    pub(crate) fn is_expired(&self, now_ms: u64) -> bool {
        self.expires_at.is_some_and(|expires_at| now_ms >= expires_at)
    }
}

/// Metadata returned by a successful write.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EntryMeta {
    pub version: u64,
    pub expires_at: Option<u64>,
}

/// TTL and preconditions for a write. The default is an unconditional write without TTL.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

impl WriteOptions {
    /// Checks the preconditions against the live version of `key`, in precedence order.
    pub(crate) fn check(&self, key: &str, live_version: Option<u64>) -> Result<(), KvError> {
        if self.only_if_absent && live_version.is_some() {
            return Err(KvError::KeyAlreadyExists { key: key.to_owned() });
        }

        if self.only_if_present && live_version.is_none() {
            return Err(KvError::KeyNotFound { key: key.to_owned() });
        }

        match self.expected_version {
            Some(expected) if live_version != Some(expected) => Err(KvError::VersionMismatch {
                key: key.to_owned(),
                expected,
                actual: live_version,
            }),
            _ => Ok(()),
        }
    }
}
