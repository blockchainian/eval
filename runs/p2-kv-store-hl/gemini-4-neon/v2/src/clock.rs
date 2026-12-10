use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

/// Time source returning milliseconds since the Unix epoch.
pub trait Clock {
    fn read_ms(&self) -> u64;
}

/// Real system clock clamped to 0 for timestamps before the Unix epoch.
#[derive(Debug, Default, Clone, Copy)]
pub struct SystemClock;

impl SystemClock {
    pub fn new() -> Self {
        Self
    }
}

impl Clock for SystemClock {
    fn read_ms(&self) -> u64 {
        let elapsed = match SystemTime::now().duration_since(UNIX_EPOCH) {
            Ok(duration) => duration,
            Err(_) => {
                return 0;
            }
        };

        u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX)
    }
}

/// Controllable clock for deterministic testing using interior mutability.
#[derive(Debug, Default)]
pub struct ManualClock {
    current_ms: AtomicU64,
}

impl ManualClock {
    pub fn new(initial_ms: u64) -> Self {
        Self {
            current_ms: AtomicU64::new(initial_ms),
        }
    }

    /// Advances the clock by `delta_ms` with saturating addition and returns the new timestamp.
    pub fn advance(&self, delta_ms: u64) -> u64 {
        let mut updated = 0;

        let _ = self
            .current_ms
            .fetch_update(Ordering::SeqCst, Ordering::SeqCst, |current| {
                let next = current.saturating_add(delta_ms);
                updated = next;
                Some(next)
            });

        updated
    }

    /// Sets the clock directly to `timestamp_ms`.
    pub fn set(&self, timestamp_ms: u64) {
        self.current_ms.store(timestamp_ms, Ordering::SeqCst);
    }
}

impl Clock for ManualClock {
    fn read_ms(&self) -> u64 {
        self.current_ms.load(Ordering::SeqCst)
    }
}
