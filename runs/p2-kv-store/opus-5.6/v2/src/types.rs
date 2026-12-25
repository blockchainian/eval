//! Data types exchanged with the store.

/// Version and expiration of a stored entry.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EntryMeta {
    /// Starts at 1 and increases by 1 on each overwrite of a live key.
    pub version: u64,
    /// Timestamp from which the entry is expired, or `None` if it never expires.
    pub expires_at_ms: Option<u64>,
}

/// A live key with its value and metadata.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub meta: EntryMeta,
}

/// Expiration and preconditions for a `set`; the default is an unconditional write without expiry.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct SetOptions {
    /// Time to live from now, or `None` to never expire.
    pub ttl_ms: Option<u64>,
    /// Write only if the live version equals this one.
    pub expected_version: Option<u64>,
    /// Write only if the key is not live.
    pub only_if_absent: bool,
    /// Write only if the key is live.
    pub only_if_present: bool,
}
