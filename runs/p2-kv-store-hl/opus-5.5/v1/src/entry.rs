//! Public data types: entries, write metadata and write options.

/// A live entry as seen by reads and scans.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    /// Expiration timestamp in milliseconds, or `None` if the entry never expires.
    pub expires_at: Option<u64>,
}

/// Metadata returned by a successful write.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EntryMeta {
    pub version: u64,
    pub expires_at: Option<u64>,
}

/// Options for a write: an optional TTL plus optional preconditions.
///
/// The default is an unconditional write with no TTL.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct WriteOptions {
    /// Time to live in milliseconds; `None` creates a non-expiring entry.
    pub ttl_ms: Option<u64>,
    /// Fail with `KeyAlreadyExists` if a live entry exists.
    pub if_absent: bool,
    /// Fail with `KeyNotFound` if no live entry exists.
    pub if_present: bool,
    /// Fail with `VersionMismatch` unless the live version equals this.
    pub expected_version: Option<u64>,
}

impl WriteOptions {
    /// Returns unconditional options with no TTL.
    pub fn new() -> Self {
        Self::default()
    }

    /// Sets the TTL in milliseconds.
    pub fn ttl(mut self, ttl_ms: u64) -> Self {
        self.ttl_ms = Some(ttl_ms);
        self
    }

    /// Requires that no live entry exists.
    pub fn if_absent(mut self) -> Self {
        self.if_absent = true;
        self
    }

    /// Requires that a live entry exists.
    pub fn if_present(mut self) -> Self {
        self.if_present = true;
        self
    }

    /// Requires that the live entry has `version`.
    pub fn expect_version(mut self, version: u64) -> Self {
        self.expected_version = Some(version);
        self
    }
}
