/// A live key-value entry stored in `KvStore`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at: Option<u64>,
}

impl Entry {
    pub(crate) fn is_expired(&self, now_ms: u64) -> bool {
        self.expires_at.is_some_and(|exp| now_ms >= exp)
    }
}

/// Metadata returned when a write succeeds.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WriteMetadata {
    pub version: u64,
    pub expires_at: Option<u64>,
}

/// Options controlling TTL and preconditions for a write operation.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

impl WriteOptions {
    /// Creates default options: no TTL and no preconditions.
    pub fn new() -> Self {
        Self::default()
    }

    /// Sets a relative TTL in milliseconds from the write timestamp.
    pub fn with_ttl_ms(mut self, ttl_ms: u64) -> Self {
        self.ttl_ms = Some(ttl_ms);
        self
    }

    /// Requires that no live entry exists for the key.
    pub fn only_if_absent(mut self) -> Self {
        self.only_if_absent = true;
        self
    }

    /// Requires that a live entry already exists for the key.
    pub fn only_if_present(mut self) -> Self {
        self.only_if_present = true;
        self
    }

    /// Requires that a live entry exists with the specified version.
    pub fn with_expected_version(mut self, version: u64) -> Self {
        self.expected_version = Some(version);
        self
    }
}
