/// A live entry as returned by reads and scans.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    /// Timestamp from which the entry is expired, or `None` if it never expires.
    pub expires_at_ms: Option<u64>,
}

/// Version and expiration assigned to an entry by a successful write.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EntryMetadata {
    pub version: u64,
    /// Timestamp from which the entry is expired, or `None` if it never expires.
    pub expires_at_ms: Option<u64>,
}

/// An entry as held by the store, which may already be expired.
#[derive(Debug)]
pub(crate) struct StoredEntry {
    pub(crate) value: Vec<u8>,
    pub(crate) metadata: EntryMetadata,
}

impl StoredEntry {
    pub(crate) fn is_live_at(&self, now_ms: u64) -> bool {
        match self.metadata.expires_at_ms {
            Some(expires_at_ms) => now_ms < expires_at_ms,
            None => true,
        }
    }

    pub(crate) fn to_entry(&self, key: &str) -> Entry {
        Entry {
            key: key.to_owned(),
            value: self.value.clone(),
            version: self.metadata.version,
            expires_at_ms: self.metadata.expires_at_ms,
        }
    }
}
