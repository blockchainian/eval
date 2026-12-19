use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug)]
pub(crate) enum Clock {
    System,
    Manual(AtomicU64),
}

impl Clock {
    pub(crate) fn now_ms(&self) -> u64 {
        match self {
            Self::System => SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_or(0, |duration| {
                    u64::try_from(duration.as_millis()).unwrap_or(u64::MAX)
                }),
            Self::Manual(time) => time.load(Ordering::Relaxed),
        }
    }

    pub(crate) fn set(&self, timestamp_ms: u64) {
        self.manual_time().store(timestamp_ms, Ordering::Relaxed);
    }

    pub(crate) fn advance(&self, elapsed_ms: u64) -> u64 {
        let time = self.manual_time();
        let previous = time.fetch_update(Ordering::Relaxed, Ordering::Relaxed, |time| {
            Some(time.saturating_add(elapsed_ms))
        });

        previous.unwrap().saturating_add(elapsed_ms)
    }

    fn manual_time(&self) -> &AtomicU64 {
        match self {
            Self::Manual(time) => time,
            Self::System => panic!("the system clock cannot be adjusted"),
        }
    }
}
