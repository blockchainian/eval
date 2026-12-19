use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

pub(crate) enum Clock {
    System,
    Manual(AtomicU64),
}

impl Clock {
    pub(crate) fn manual(timestamp: u64) -> Self {
        Self::Manual(AtomicU64::new(timestamp))
    }

    pub(crate) fn now(&self) -> u64 {
        match self {
            Self::System => SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_or(0, |duration| {
                    u64::try_from(duration.as_millis()).unwrap_or(u64::MAX)
                }),
            Self::Manual(timestamp) => timestamp.load(Ordering::Relaxed),
        }
    }

    pub(crate) fn advance(&self, milliseconds: u64) {
        if let Self::Manual(timestamp) = self {
            let _ = timestamp.fetch_update(Ordering::Relaxed, Ordering::Relaxed, |now| {
                Some(now.saturating_add(milliseconds))
            });
        }
    }

    pub(crate) fn set(&self, milliseconds: u64) {
        if let Self::Manual(timestamp) = self {
            timestamp.store(milliseconds, Ordering::Relaxed);
        }
    }
}
