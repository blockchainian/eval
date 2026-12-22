use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

/// Source of the current time used to evaluate entry expiration.
pub trait Clock: Send + Sync {
    /// Returns the current timestamp in milliseconds.
    fn now_ms(&self) -> u64;
}

/// Clock backed by the operating system, in milliseconds since the Unix epoch.
#[derive(Debug, Clone, Copy, Default)]
pub struct SystemClock;

impl Clock for SystemClock {
    fn now_ms(&self) -> u64 {
        match SystemTime::now().duration_since(UNIX_EPOCH) {
            Ok(since_epoch) => u64::try_from(since_epoch.as_millis()).unwrap_or(u64::MAX),
            Err(_) => 0,
        }
    }
}

/// Clock that only moves when told to.
#[derive(Debug)]
pub struct ManualClock {
    current_ms: AtomicU64,
}

impl ManualClock {
    pub fn new(initial_ms: u64) -> Self {
        Self {
            current_ms: AtomicU64::new(initial_ms),
        }
    }

    /// Moves the clock forward, stopping at `u64::MAX` instead of wrapping.
    pub fn advance(&self, delta_ms: u64) {
        let mut observed_ms = self.current_ms.load(Ordering::SeqCst);

        // Retry until no other thread changed the clock between the read and the write.
        while let Err(changed_ms) = self.current_ms.compare_exchange_weak(
            observed_ms,
            observed_ms.saturating_add(delta_ms),
            Ordering::SeqCst,
            Ordering::SeqCst,
        ) {
            observed_ms = changed_ms;
        }
    }

    pub fn set(&self, now_ms: u64) {
        self.current_ms.store(now_ms, Ordering::SeqCst);
    }
}

impl Clock for ManualClock {
    fn now_ms(&self) -> u64 {
        self.current_ms.load(Ordering::SeqCst)
    }
}
