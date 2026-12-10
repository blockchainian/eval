//! Plain data types exchanged with the store.

/// Version and expiry of a stored key.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EntryMeta {
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

/// A live key with its value and metadata.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub meta: EntryMeta,
}

/// Options controlling expiry and preconditions of a `set`.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct SetOptions {
    pub ttl_ms: Option<u64>,
    pub expected_version: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
}
