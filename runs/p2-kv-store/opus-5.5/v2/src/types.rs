/// Metadata attached to every stored value.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EntryMeta {
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

impl EntryMeta {
    /// An entry is expired once the clock reaches its expiration timestamp.
    pub(crate) fn is_expired_at(&self, now_ms: u64) -> bool {
        self.expires_at_ms
            .is_some_and(|expires_at| now_ms >= expires_at)
    }
}

/// A live key with its value and metadata, as returned by reads.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub meta: EntryMeta,
}

/// Options controlling expiration and the preconditions of a `set`.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct SetOptions {
    pub ttl_ms: Option<u64>,
    pub expected_version: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
}
