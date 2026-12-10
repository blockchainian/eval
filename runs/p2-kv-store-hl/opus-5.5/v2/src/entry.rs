/// A live entry as seen by readers.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    /// Expiration timestamp in milliseconds; `None` never expires.
    pub expires_at: Option<u64>,
}

/// Metadata returned by a successful write.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EntryMeta {
    pub version: u64,
    /// Expiration timestamp in milliseconds; `None` never expires.
    pub expires_at: Option<u64>,
}
