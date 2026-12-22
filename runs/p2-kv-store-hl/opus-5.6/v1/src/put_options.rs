use crate::error::StoreError;

/// Optional TTL and preconditions of a write.
///
/// The default is an unconditional write that never expires.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct PutOptions {
    pub(crate) ttl_ms: Option<u64>,
    only_if_absent: bool,
    only_if_present: bool,
    expected_version: Option<u64>,
}

impl PutOptions {
    pub fn new() -> Self {
        Self::default()
    }

    /// Expires the entry `ttl_ms` milliseconds after the write; 0 expires it immediately.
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
    pub fn expected_version(mut self, expected_version: u64) -> Self {
        self.expected_version = Some(expected_version);
        self
    }

    /// Checks every precondition against the version of the key's live entry, if any.
    pub(crate) fn check_preconditions(
        &self,
        key: &str,
        live_version: Option<u64>,
    ) -> Result<(), StoreError> {
        if self.only_if_absent && live_version.is_some() {
            return Err(StoreError::KeyAlreadyExists {
                key: key.to_owned(),
            });
        }

        if self.only_if_present && live_version.is_none() {
            return Err(StoreError::KeyNotFound {
                key: key.to_owned(),
            });
        }

        match self.expected_version {
            Some(expected) => check_expected_version(key, expected, live_version),
            None => Ok(()),
        }
    }
}

pub(crate) fn check_expected_version(
    key: &str,
    expected: u64,
    live_version: Option<u64>,
) -> Result<(), StoreError> {
    if live_version == Some(expected) {
        return Ok(());
    }

    Err(StoreError::VersionMismatch {
        key: key.to_owned(),
        expected,
        actual: live_version,
    })
}
