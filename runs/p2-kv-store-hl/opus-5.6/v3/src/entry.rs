/// A live key with its value and metadata.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    /// Timestamp from which the entry is expired, or `None` if it never expires.
    pub expires_at_ms: Option<u64>,
}

/// Metadata assigned to an entry by a successful write.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WriteMetadata {
    pub version: u64,
    /// Timestamp from which the entry is expired, or `None` if it never expires.
    pub expires_at_ms: Option<u64>,
}
