use crate::error::KvError;

/// Optional TTL and preconditions for a write.
///
/// The default is an unconditional write that never expires. Options can be combined; every
/// requested precondition must hold for the write to succeed.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct WriteOptions {
    ttl_ms: Option<u64>,
    only_if_absent: bool,
    only_if_present: bool,
    expected_version: Option<u64>,
}

impl WriteOptions {
    pub fn new() -> Self {
        Self::default()
    }

    /// Expires the entry `ttl_ms` after the write; 0 expires it immediately.
    pub fn ttl_ms(mut self, ttl_ms: u64) -> Self {
        self.ttl_ms = Some(ttl_ms);
        self
    }

    /// Requires that the key has no live entry.
    pub fn only_if_absent(mut self) -> Self {
        self.only_if_absent = true;
        self
    }

    /// Requires that the key has a live entry.
    pub fn only_if_present(mut self) -> Self {
        self.only_if_present = true;
        self
    }

    /// Requires that the key has a live entry with exactly this version.
    pub fn expected_version(mut self, version: u64) -> Self {
        self.expected_version = Some(version);
        self
    }

    pub(crate) fn expires_at_ms(&self, now_ms: u64) -> Option<u64> {
        self.ttl_ms.map(|ttl_ms| now_ms.saturating_add(ttl_ms))
    }

    pub(crate) fn check_preconditions(
        &self,
        key: &str,
        live_version: Option<u64>,
    ) -> Result<(), KvError> {
        if self.only_if_absent && live_version.is_some() {
            return Err(KvError::KeyAlreadyExists {
                key: key.to_owned(),
            });
        }

        if self.only_if_present && live_version.is_none() {
            return Err(KvError::KeyNotFound {
                key: key.to_owned(),
            });
        }

        match self.expected_version {
            Some(expected_version) => check_version(key, expected_version, live_version),
            None => Ok(()),
        }
    }
}

pub(crate) fn check_version(
    key: &str,
    expected_version: u64,
    live_version: Option<u64>,
) -> Result<(), KvError> {
    if live_version == Some(expected_version) {
        return Ok(());
    }

    Err(KvError::VersionMismatch {
        key: key.to_owned(),
        expected: expected_version,
        actual: live_version,
    })
}
