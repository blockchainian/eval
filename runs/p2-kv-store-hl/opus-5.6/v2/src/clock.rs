use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

/// Source of the current time, in milliseconds.
pub trait Clock {
    fn now_millis(&self) -> u64;
}

/// Real time, in milliseconds since the Unix epoch.
#[derive(Debug, Clone, Copy, Default)]
pub struct SystemClock;

impl Clock for SystemClock {
    /// Returns 0 if the system time precedes the Unix epoch.
    fn now_millis(&self) -> u64 {
        match SystemTime::now().duration_since(UNIX_EPOCH) {
            Ok(since_epoch) => u64::try_from(since_epoch.as_millis()).unwrap_or(u64::MAX),
            Err(_) => 0,
        }
    }
}

/// Time that only moves when told to, for deterministic tests.
///
/// Every method takes `&self`, so the clock can be driven through
/// [`KvStore::clock`](crate::KvStore::clock).
#[derive(Debug, Default)]
pub struct ManualClock {
    now_millis: AtomicU64,
}

impl ManualClock {
    pub fn new(start_millis: u64) -> Self {
        Self {
            now_millis: AtomicU64::new(start_millis),
        }
    }

    /// Moves time forward, saturating at `u64::MAX`.
    pub fn advance(&self, delta_millis: u64) {
        let mut observed_millis = self.now_millis.load(Ordering::SeqCst);

        // Retry until no other thread changes the time between read and write.
        while let Err(changed_millis) = self.now_millis.compare_exchange_weak(
            observed_millis,
            observed_millis.saturating_add(delta_millis),
            Ordering::SeqCst,
            Ordering::SeqCst,
        ) {
            observed_millis = changed_millis;
        }
    }

    /// Sets the time directly; it may move backwards.
    pub fn set(&self, timestamp_millis: u64) {
        self.now_millis.store(timestamp_millis, Ordering::SeqCst);
    }
}

impl Clock for ManualClock {
    fn now_millis(&self) -> u64 {
        self.now_millis.load(Ordering::SeqCst)
    }
}
