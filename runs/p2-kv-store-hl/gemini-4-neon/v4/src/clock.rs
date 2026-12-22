use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

/// Source of timestamps in milliseconds since the Unix epoch.
pub trait Clock {
    /// Returns the current timestamp in milliseconds.
    fn now_ms(&self) -> u64;
}

/// Real wall-clock backed by [`SystemTime`].
#[derive(Debug, Default, Clone, Copy)]
pub struct SystemClock;

impl SystemClock {
    /// Creates a new system clock.
    pub fn new() -> Self {
        Self
    }
}

impl Clock for SystemClock {
    fn now_ms(&self) -> u64 {
        match SystemTime::now().duration_since(UNIX_EPOCH) {
            Ok(elapsed) => u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX),
            Err(_) => 0,
        }
    }
}

/// Controllable clock for deterministic testing.
///
/// Cloning a `ManualClock` produces a handle to the same underlying timestamp,
/// allowing callers to advance or set time through shared references.
#[derive(Debug, Clone)]
pub struct ManualClock {
    current_ms: Arc<AtomicU64>,
}

impl ManualClock {
    /// Creates a manual clock initialized to `initial_ms`.
    pub fn new(initial_ms: u64) -> Self {
        Self {
            current_ms: Arc::new(AtomicU64::new(initial_ms)),
        }
    }

    /// Returns the current timestamp in milliseconds.
    pub fn now_ms(&self) -> u64 {
        self.current_ms.load(Ordering::SeqCst)
    }

    /// Advances the clock by `delta_ms` using saturating addition and returns the new timestamp.
    pub fn advance_ms(&self, delta_ms: u64) -> u64 {
        let mut updated_ms = 0;

        let _ = self
            .current_ms
            .fetch_update(Ordering::SeqCst, Ordering::SeqCst, |current| {
                let next = current.saturating_add(delta_ms);
                updated_ms = next;
                Some(next)
            });

        updated_ms
    }

    /// Sets the clock directly to `timestamp_ms`.
    pub fn set_ms(&self, timestamp_ms: u64) {
        self.current_ms.store(timestamp_ms, Ordering::SeqCst);
    }
}

impl Default for ManualClock {
    fn default() -> Self {
        Self::new(0)
    }
}

impl Clock for ManualClock {
    fn now_ms(&self) -> u64 {
        ManualClock::now_ms(self)
    }
}
