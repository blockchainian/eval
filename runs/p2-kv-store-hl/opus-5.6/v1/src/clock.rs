use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

/// Source of the current time, in milliseconds.
pub trait Clock {
    fn now_ms(&self) -> u64;
}

/// Real system time as milliseconds since the Unix epoch.
#[derive(Debug, Clone, Copy, Default)]
pub struct SystemClock;

impl Clock for SystemClock {
    /// Returns 0 if the system time precedes the Unix epoch.
    fn now_ms(&self) -> u64 {
        match SystemTime::now().duration_since(UNIX_EPOCH) {
            Ok(elapsed) => u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX),
            Err(_) => 0,
        }
    }
}

/// Manually controlled time for deterministic tests.
///
/// Clones share the same underlying time, so a clone kept outside the store
/// controls the store's clock.
#[derive(Debug, Clone, Default)]
pub struct ManualClock {
    now_ms: Arc<AtomicU64>,
}

impl ManualClock {
    pub fn new(initial_ms: u64) -> Self {
        Self {
            now_ms: Arc::new(AtomicU64::new(initial_ms)),
        }
    }

    /// Moves time forward, saturating at `u64::MAX`.
    pub fn advance_ms(&self, delta_ms: u64) {
        let add_delta = |now_ms: u64| Some(now_ms.saturating_add(delta_ms));

        self.now_ms
            .fetch_update(Ordering::SeqCst, Ordering::SeqCst, add_delta)
            .expect("add_delta always returns a new time");
    }

    /// Sets the current time, which may be earlier than the previous one.
    pub fn set_ms(&self, now_ms: u64) {
        self.now_ms.store(now_ms, Ordering::SeqCst);
    }
}

impl Clock for ManualClock {
    fn now_ms(&self) -> u64 {
        self.now_ms.load(Ordering::SeqCst)
    }
}
