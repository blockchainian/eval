/// TTL and preconditions for a write.
///
/// `WriteOptions::default()` is an unconditional write with no TTL.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct WriteOptions {
    /// Time to live in milliseconds; `None` never expires.
    pub ttl_ms: Option<u64>,
    /// Fail with `KeyAlreadyExists` when a live entry exists.
    pub only_if_absent: bool,
    /// Fail with `KeyNotFound` when no live entry exists.
    pub only_if_present: bool,
    /// Fail with `VersionMismatch` unless the live version equals this.
    pub expected_version: Option<u64>,
}

impl WriteOptions {
    /// Sets the time to live in milliseconds.
    pub fn ttl_ms(mut self, ttl_ms: u64) -> Self {
        self.ttl_ms = Some(ttl_ms);
        self
    }

    /// Requires that no live entry exists.
    pub fn only_if_absent(mut self) -> Self {
        self.only_if_absent = true;
        self
    }

    /// Requires that a live entry exists.
    pub fn only_if_present(mut self) -> Self {
        self.only_if_present = true;
        self
    }

    /// Requires that the live entry has `version`.
    pub fn expected_version(mut self, version: u64) -> Self {
        self.expected_version = Some(version);
        self
    }
}
