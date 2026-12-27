use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

/// A source of the current time in milliseconds.
pub trait Clock {
    fn now_ms(&self) -> u64;
}

/// Unix epoch time, clamped to 0 when the system time precedes the epoch.
#[derive(Debug, Default, Clone, Copy)]
pub struct SystemClock;

impl Clock for SystemClock {
    fn now_ms(&self) -> u64 {
        let elapsed_since_epoch = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default();

        u64::try_from(elapsed_since_epoch.as_millis()).unwrap_or(u64::MAX)
    }
}

/// A clock that moves only when told to, through a shared reference.
#[derive(Debug, Default)]
pub struct ManualClock {
    current_ms: AtomicU64,
}

impl ManualClock {
    pub fn new(now_ms: u64) -> Self {
        Self {
            current_ms: AtomicU64::new(now_ms),
        }
    }

    /// Moves time forward, stopping at `u64::MAX`.
    pub fn advance_ms(&self, duration_ms: u64) {
        let mut observed_ms = self.current_ms.load(Ordering::SeqCst);

        while let Err(newer_ms) = self.current_ms.compare_exchange_weak(
            observed_ms,
            observed_ms.saturating_add(duration_ms),
            Ordering::SeqCst,
            Ordering::SeqCst,
        ) {
            observed_ms = newer_ms;
        }
    }

    pub fn set_ms(&self, now_ms: u64) {
        self.current_ms.store(now_ms, Ordering::SeqCst);
    }
}

impl Clock for ManualClock {
    fn now_ms(&self) -> u64 {
        self.current_ms.load(Ordering::SeqCst)
    }
}
