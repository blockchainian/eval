/// A live entry returned by a read or a scan.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    /// `None` when the entry never expires.
    pub expires_at_millis: Option<u64>,
}

/// What a successful write assigned to the entry.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WriteMetadata {
    pub version: u64,
    /// `None` when the entry never expires.
    pub expires_at_millis: Option<u64>,
}
