/// A stored key-value entry with its version and optional expiration timestamp.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

/// Metadata returned after a successful write operation.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WriteMeta {
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

/// Options controlling conditional writes and time-to-live on put operations.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct PutOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

impl PutOptions {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn with_ttl_ms(mut self, ttl_ms: u64) -> Self {
        self.ttl_ms = Some(ttl_ms);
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

    pub fn with_expected_version(mut self, version: u64) -> Self {
        self.expected_version = Some(version);
        self
    }
}
