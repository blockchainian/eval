use crate::entry::Entry;
use crate::error::KvError;

/// An optional TTL and optional preconditions for a write.
///
/// The default is an unconditional write that never expires.
#[derive(Debug, Clone, Default)]
pub struct WriteOptions {
    pub(crate) ttl_millis: Option<u64>,
    only_if_absent: bool,
    only_if_present: bool,
    expected_version: Option<u64>,
}

impl WriteOptions {
    pub fn new() -> Self {
        Self::default()
    }

    /// Expires the entry this long after the write; 0 expires it immediately.
    pub fn ttl_millis(mut self, ttl_millis: u64) -> Self {
        self.ttl_millis = Some(ttl_millis);
        self
    }

    pub fn only_if_absent(mut self) -> Self {
        self.only_if_absent = true;
        self
    }

    pub fn only_if_present(mut self) -> Self {
        self.only_if_present = true;
        self
    }

    pub fn expected_version(mut self, expected_version: u64) -> Self {
        self.expected_version = Some(expected_version);
        self
    }

    /// Checks the preconditions in order of precedence against the key's live entry.
    pub(crate) fn check_preconditions(
        &self,
        key: &str,
        live_entry: Option<&Entry>,
    ) -> Result<(), KvError> {
        if self.only_if_absent && live_entry.is_some() {
            return Err(KvError::KeyAlreadyExists {
                key: key.to_owned(),
            });
        }

        if self.only_if_present && live_entry.is_none() {
            return Err(KvError::KeyNotFound {
                key: key.to_owned(),
            });
        }

        if let Some(expected_version) = self.expected_version {
            check_version(key, live_entry, expected_version)?;
        }

        Ok(())
    }
}

/// Requires the key to have a live entry at exactly the expected version.
pub(crate) fn check_version(
    key: &str,
    live_entry: Option<&Entry>,
    expected_version: u64,
) -> Result<(), KvError> {
    let actual_version = live_entry.map(Entry::version);

    if actual_version != Some(expected_version) {
        return Err(KvError::VersionMismatch {
            key: key.to_owned(),
            expected: expected_version,
            actual: actual_version,
        });
    }

    Ok(())
}
