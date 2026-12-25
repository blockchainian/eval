#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EntryMeta {
    /// Starts at 1 when the key is created and grows by 1 on each overwrite.
    pub version: u64,
    /// Timestamp from which the entry counts as absent; `None` never expires.
    pub expires_at_ms: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub meta: EntryMeta,
}

/// Expiration and preconditions for a `set`; the default is an unconditional
/// write that never expires.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct SetOptions {
    pub ttl_ms: Option<u64>,
    pub expected_version: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
}
