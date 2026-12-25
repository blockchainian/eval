/// A live key-value entry returned by point reads and prefix scans.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub bytes: Vec<u8>,
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

/// Metadata returned after a successful write.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WriteMetadata {
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

/// Optional TTL and preconditions for write operations.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

impl WriteOptions {
    /// Creates default unconditional write options with no TTL.
    pub fn new() -> Self {
        Self::default()
    }

    /// Sets a time-to-live duration in milliseconds from the current clock timestamp.
    pub fn with_ttl_ms(mut self, ttl_ms: u64) -> Self {
        self.ttl_ms = Some(ttl_ms);
        self
    }

    /// Requires that no live entry currently exists for the key.
    pub fn only_if_absent(mut self) -> Self {
        self.only_if_absent = true;
        self
    }

    /// Requires that a live entry currently exists for the key.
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

/// Internal entry stored in the base map or a transaction overlay.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct StoredEntry {
    pub(crate) bytes: Vec<u8>,
    pub(crate) version: u64,
    pub(crate) expires_at_ms: Option<u64>,
}

impl StoredEntry {
    pub(crate) fn is_expired(&self, now_ms: u64) -> bool {
        match self.expires_at_ms {
            Some(expires_at_ms) => now_ms >= expires_at_ms,
            None => false,
        }
    }

    pub(crate) fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            bytes: self.bytes.clone(),
            version: self.version,
            expires_at_ms: self.expires_at_ms,
        }
    }
}
