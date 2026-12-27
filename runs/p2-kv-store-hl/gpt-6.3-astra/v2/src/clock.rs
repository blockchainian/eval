use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

pub trait Clock {
    fn now_ms(&self) -> u64;
}

#[derive(Clone, Copy, Debug, Default)]
pub struct SystemClock;

impl Clock for SystemClock {
    fn now_ms(&self) -> u64 {
        let elapsed = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default();
        u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX)
    }
}

#[derive(Clone, Debug, Default)]
pub struct ManualClock {
    timestamp_ms: Arc<AtomicU64>,
}

impl ManualClock {
    pub fn new(timestamp_ms: u64) -> Self {
        Self {
            timestamp_ms: Arc::new(AtomicU64::new(timestamp_ms)),
        }
    }

    pub fn advance(&self, delta_ms: u64) {
        let _ = self
            .timestamp_ms
            .fetch_update(Ordering::Relaxed, Ordering::Relaxed, |now| {
                Some(now.saturating_add(delta_ms))
            });
    }

    pub fn set(&self, timestamp_ms: u64) {
        self.timestamp_ms.store(timestamp_ms, Ordering::Relaxed);
    }
}

impl Clock for ManualClock {
    fn now_ms(&self) -> u64 {
        self.timestamp_ms.load(Ordering::Relaxed)
    }
}
