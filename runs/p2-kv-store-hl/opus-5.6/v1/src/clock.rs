use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

/// Source of the current time, in milliseconds since the Unix epoch.
pub trait Clock {
    fn now_ms(&self) -> u64;
}

/// Reads the real system time.
#[derive(Debug, Clone, Copy, Default)]
pub struct SystemClock;

impl Clock for SystemClock {
    /// Returns 0 if the system time precedes the Unix epoch.
    fn now_ms(&self) -> u64 {
        match SystemTime::now().duration_since(UNIX_EPOCH) {
            Ok(since_epoch) => u64::try_from(since_epoch.as_millis()).unwrap_or(u64::MAX),
            Err(_) => 0,
        }
    }
}

/// A clock that only moves when told to.
///
/// Clones share the same time, so a clone kept outside the store controls the store's clock.
#[derive(Debug, Clone, Default)]
pub struct ManualClock {
    current_ms: Arc<AtomicU64>,
}

impl ManualClock {
    pub fn new(start_ms: u64) -> Self {
        Self {
            current_ms: Arc::new(AtomicU64::new(start_ms)),
        }
    }

    /// Moves time forward, stopping at `u64::MAX` on overflow.
    pub fn advance_ms(&self, delta_ms: u64) {
        let mut observed_ms = self.current_ms.load(Ordering::SeqCst);

        // Retry until no other handle changed the time between the read and the write.
        while let Err(changed_ms) = self.current_ms.compare_exchange(
            observed_ms,
            observed_ms.saturating_add(delta_ms),
            Ordering::SeqCst,
            Ordering::SeqCst,
        ) {
            observed_ms = changed_ms;
        }
    }

    /// Sets the time directly; it may move backwards.
    pub fn set_ms(&self, timestamp_ms: u64) {
        self.current_ms.store(timestamp_ms, Ordering::SeqCst);
    }
}

impl Clock for ManualClock {
    fn now_ms(&self) -> u64 {
        self.current_ms.load(Ordering::SeqCst)
    }
}
