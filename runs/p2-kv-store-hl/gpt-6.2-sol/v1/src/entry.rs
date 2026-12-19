/// The value and metadata associated with a key.
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    pub expires_at: Option<u64>,
}

impl Entry {
    pub(crate) fn is_expired(&self, now_ms: u64) -> bool {
        self.expires_at
            .is_some_and(|expires_at| now_ms >= expires_at)
    }
}

/// The metadata assigned to a successful write.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct WriteMetadata {
    pub version: u64,
    pub expires_at: Option<u64>,
}

/// Optional expiration and preconditions for a write.
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}
