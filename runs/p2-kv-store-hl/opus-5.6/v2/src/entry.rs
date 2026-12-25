use std::sync::Arc;

/// A stored key with its value, version, and optional expiration.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub(crate) key: Arc<str>,
    pub(crate) value: Vec<u8>,
    pub(crate) metadata: WriteMetadata,
}

impl Entry {
    pub fn key(&self) -> &str {
        &self.key
    }

    pub fn value(&self) -> &[u8] {
        &self.value
    }

    pub fn version(&self) -> u64 {
        self.metadata.version
    }

    /// Returns when the entry expires, or `None` if it never does.
    pub fn expires_at_millis(&self) -> Option<u64> {
        self.metadata.expires_at_millis
    }

    pub(crate) fn is_expired(&self, now_millis: u64) -> bool {
        self.expires_at_millis()
            .is_some_and(|expires_at_millis| now_millis >= expires_at_millis)
    }
}

/// The version and expiration that a successful write assigned to its entry.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WriteMetadata {
    pub version: u64,
    pub expires_at_millis: Option<u64>,
}
