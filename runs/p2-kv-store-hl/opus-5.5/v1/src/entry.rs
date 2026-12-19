/// A live key-value entry.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub version: u64,
    /// Expiration timestamp in milliseconds; `None` never expires.
    pub expires_at: Option<u64>,
}

impl Entry {
    /// Returns the metadata assigned by the last write.
    pub fn meta(&self) -> EntryMeta {
        EntryMeta {
            version: self.version,
            expires_at: self.expires_at,
        }
    }

    /// Returns whether the entry is expired at `now_ms`.
    pub fn is_expired(&self, now_ms: u64) -> bool {
        self.expires_at.is_some_and(|expires_at| now_ms >= expires_at)
    }
}

/// Metadata returned by a successful write.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EntryMeta {
    pub version: u64,
    pub expires_at: Option<u64>,
}

/// TTL and preconditions of a write. The default is an unconditional write without TTL.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct WriteOptions {
    pub ttl_ms: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
    pub expected_version: Option<u64>,
}

impl WriteOptions {
    /// Expires the entry `ttl_ms` milliseconds after the write.
    pub fn ttl(mut self, ttl_ms: u64) -> Self {
        self.ttl_ms = Some(ttl_ms);
        self
    }

    /// Fails with `KeyAlreadyExists` when a live entry exists.
    pub fn if_absent(mut self) -> Self {
        self.only_if_absent = true;
        self
    }

    /// Fails with `KeyNotFound` when no live entry exists.
    pub fn if_present(mut self) -> Self {
        self.only_if_present = true;
        self
    }

    /// Fails with `VersionMismatch` unless the live entry has `version`.
    pub fn if_version(mut self, version: u64) -> Self {
        self.expected_version = Some(version);
        self
    }
}
