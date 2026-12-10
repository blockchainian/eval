/// A live key-value entry stored in the KV store.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

impl Entry {
    pub(crate) fn is_expired_at(&self, now_ms: u64) -> bool {
        match self.expires_at_ms {
            Some(expires_at_ms) => now_ms >= expires_at_ms,
            None => false,
        }
    }
}

/// Metadata returned after a successful write.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WriteMetadata {
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

/// Optional TTL and precondition settings for write operations.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

impl WriteOptions {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn set_ttl_ms(mut self, ttl_ms: u64) -> Self {
        self.ttl_ms = Some(ttl_ms);
        self
    }

    pub fn require_absent(mut self) -> Self {
        self.only_if_absent = true;
        self
    }

    pub fn require_present(mut self) -> Self {
        self.only_if_present = true;
        self
    }

    pub fn require_version(mut self, expected_version: u64) -> Self {
        self.expected_version = Some(expected_version);
        self
    }
}
