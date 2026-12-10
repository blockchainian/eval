use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

/// A system clock or a controllable clock measured in milliseconds.
#[derive(Debug, Default)]
pub enum Clock {
    #[default]
    System,
    Manual(AtomicU64),
}

impl Clock {
    pub fn manual(timestamp_ms: u64) -> Self {
        Self::Manual(AtomicU64::new(timestamp_ms))
    }

    pub fn now(&self) -> u64 {
        match self {
            Self::System => SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_or(0, |duration| {
                    duration.as_millis().try_into().unwrap_or(u64::MAX)
                }),
            Self::Manual(timestamp) => timestamp.load(Ordering::Relaxed),
        }
    }

    /// Returns the updated timestamp, or `None` for a system clock.
    pub fn advance(&self, millis: u64) -> Option<u64> {
        let Self::Manual(timestamp) = self else {
            return None;
        };

        timestamp
            .fetch_update(Ordering::Relaxed, Ordering::Relaxed, |now| {
                Some(now.saturating_add(millis))
            })
            .ok()
            .map(|previous| previous.saturating_add(millis))
    }

    /// Returns whether the clock accepted the timestamp.
    pub fn set(&self, timestamp_ms: u64) -> bool {
        let Self::Manual(timestamp) = self else {
            return false;
        };

        timestamp.store(timestamp_ms, Ordering::Relaxed);
        true
    }
}
