/// A live key-value pair, as returned by reads and scans.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub metadata: EntryMetadata,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EntryMetadata {
    /// Starts at 1 and grows by 1 on each overwrite of the live entry.
    pub version: u64,
    /// `None` when the entry never expires.
    pub expires_at_ms: Option<u64>,
}

/// Optional TTL and preconditions of a write. The default writes
/// unconditionally and never expires.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}
