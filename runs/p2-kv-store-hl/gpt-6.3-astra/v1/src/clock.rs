use std::cell::Cell;
use std::time::{SystemTime, UNIX_EPOCH};

pub trait Clock {
    fn now_ms(&self) -> u64;
}

#[derive(Debug, Default)]
pub struct SystemClock;

impl Clock for SystemClock {
    fn now_ms(&self) -> u64 {
        let elapsed = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default();
        elapsed.as_millis() as u64
    }
}

#[derive(Debug)]
pub struct ManualClock {
    timestamp: Cell<u64>,
}

impl ManualClock {
    pub fn new(timestamp_ms: u64) -> Self {
        Self {
            timestamp: Cell::new(timestamp_ms),
        }
    }

    pub fn set(&self, timestamp_ms: u64) {
        self.timestamp.set(timestamp_ms);
    }

    pub fn advance(&self, elapsed_ms: u64) {
        self.set(self.now_ms().saturating_add(elapsed_ms));
    }
}

impl Clock for ManualClock {
    fn now_ms(&self) -> u64 {
        self.timestamp.get()
    }
}
