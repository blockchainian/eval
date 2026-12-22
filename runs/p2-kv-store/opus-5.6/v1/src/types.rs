#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EntryMeta {
    /// Starts at 1 and grows by 1 on each overwrite of a live key.
    pub version: u64,
    /// The entry is expired once the clock reaches this timestamp; `None` never expires.
    pub expires_at_ms: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub meta: EntryMeta,
}

/// Expiration and preconditions for a `set`; the default writes unconditionally, without a TTL.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct SetOptions {
    pub ttl_ms: Option<u64>,
    pub expected_version: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
}
