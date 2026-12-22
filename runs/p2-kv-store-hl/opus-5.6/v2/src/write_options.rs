use crate::error::KvError;

/// Optional TTL and preconditions for a write.
///
/// The default is an unconditional write that never expires. Preconditions can
/// be combined; the first one that fails, in the order only-if-absent,
/// only-if-present, expected version, determines the error.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct WriteOptions {
    ttl_millis: Option<u64>,
    only_if_absent: bool,
    only_if_present: bool,
    expected_version: Option<u64>,
}

impl WriteOptions {
    pub fn new() -> Self {
        Self::default()
    }

    /// Expires the entry this long after the write; 0 expires it immediately.
    pub fn with_ttl_millis(mut self, ttl_millis: u64) -> Self {
        self.ttl_millis = Some(ttl_millis);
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
    pub fn expect_version(mut self, expected_version: u64) -> Self {
        self.expected_version = Some(expected_version);
        self
    }

    pub(crate) fn compute_expiration(&self, now_millis: u64) -> Option<u64> {
        self.ttl_millis
            .map(|ttl_millis| now_millis.saturating_add(ttl_millis))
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
