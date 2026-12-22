use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

/// Source of millisecond timestamps for TTL calculations and expiration checks.
pub trait Clock {
    /// Returns the current timestamp in milliseconds.
    fn now_ms(&self) -> u64;
}

/// Real wall-clock backed by `std::time::SystemTime` in Unix epoch milliseconds.
#[derive(Debug, Default, Clone, Copy)]
pub struct SystemClock;

impl SystemClock {
    /// Creates a new `SystemClock`.
    pub fn new() -> Self {
        Self
    }
}

impl Clock for SystemClock {
    fn now_ms(&self) -> u64 {
        match SystemTime::now().duration_since(UNIX_EPOCH) {
            Ok(duration) => u64::try_from(duration.as_millis()).unwrap_or(u64::MAX),
            Err(_) => 0,
        }
    }
}

/// Deterministic, manually controlled clock for testing.
///
/// Cloning a `ManualClock` shares the same underlying timestamp so callers can
/// control time either through a cloned handle or via `KvStore::clock()`.
#[derive(Debug, Clone)]
pub struct ManualClock {
    now_ms: Arc<AtomicU64>,
}

impl ManualClock {
    /// Creates a manual clock initialized to `initial_ms`.
    pub fn new(initial_ms: u64) -> Self {
        Self {
            now_ms: Arc::new(AtomicU64::new(initial_ms)),
        }
    }

    /// Advances the clock by `delta_ms` using saturating addition and returns the new timestamp.
    pub fn advance(&self, delta_ms: u64) -> u64 {
        let mut updated = 0;
        let _ = self
            .now_ms
            .fetch_update(Ordering::SeqCst, Ordering::SeqCst, |current| {
                updated = current.saturating_add(delta_ms);
                Some(updated)
            });
        updated
    }

    /// Sets the clock directly to `timestamp_ms`.
    pub fn set(&self, timestamp_ms: u64) {
        self.now_ms.store(timestamp_ms, Ordering::SeqCst);
    }
}

impl Default for ManualClock {
    fn default() -> Self {
        Self::new(0)
    }
}

impl Clock for ManualClock {
    fn now_ms(&self) -> u64 {
        self.now_ms.load(Ordering::SeqCst)
    }
}
