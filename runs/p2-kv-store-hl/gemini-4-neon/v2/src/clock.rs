use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

pub trait KvClock {
    fn now_ms(&self) -> u64;
}

#[derive(Debug, Default, Clone, Copy)]
pub struct SystemClock;

impl KvClock for SystemClock {
    fn now_ms(&self) -> u64 {
        let elapsed = match SystemTime::now().duration_since(UNIX_EPOCH) {
            Ok(duration) => duration,
            Err(_) => return 0,
        };

        u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX)
    }
}

#[derive(Debug, Clone)]
pub struct ManualClock {
    current_time_ms: Arc<AtomicU64>,
}

impl ManualClock {
    pub fn new(initial_ms: u64) -> Self {
        Self {
            current_time_ms: Arc::new(AtomicU64::new(initial_ms)),
        }
    }

    pub fn advance_ms(&self, delta_ms: u64) -> u64 {
        match self.current_time_ms.fetch_update(
            Ordering::SeqCst,
            Ordering::SeqCst,
            |current_ms| Some(current_ms.saturating_add(delta_ms)),
        ) {
            Ok(previous_ms) => previous_ms.saturating_add(delta_ms),
            Err(_) => unreachable!("fetch_update closure always returns Some"),
        }
    }

    pub fn set_time_ms(&self, timestamp_ms: u64) {
        self.current_time_ms.store(timestamp_ms, Ordering::SeqCst);
    }
}

impl Default for ManualClock {
    fn default() -> Self {
        Self::new(0)
    }
}

impl KvClock for ManualClock {
    fn now_ms(&self) -> u64 {
        self.current_time_ms.load(Ordering::SeqCst)
    }
}
