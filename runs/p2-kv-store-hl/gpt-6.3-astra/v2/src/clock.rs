use std::cell::Cell;
use std::rc::Rc;
use std::time::{SystemTime, UNIX_EPOCH};

pub trait Clock {
    fn now_ms(&self) -> u64;
}

#[derive(Debug, Default, Clone, Copy)]
pub struct SystemClock;

impl Clock for SystemClock {
    fn now_ms(&self) -> u64 {
        let elapsed = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default();
        u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX)
    }
}

/// Clones share a single timestamp.
#[derive(Debug, Clone)]
pub struct ManualClock {
    timestamp_ms: Rc<Cell<u64>>,
}

impl ManualClock {
    pub fn new(timestamp_ms: u64) -> Self {
        Self {
            timestamp_ms: Rc::new(Cell::new(timestamp_ms)),
        }
    }

    pub fn advance(&self, ms: u64) -> u64 {
        let next = self.now_ms().saturating_add(ms);
        self.set(next);
        next
    }

    pub fn set(&self, timestamp_ms: u64) {
        self.timestamp_ms.set(timestamp_ms);
    }
}

impl Clock for ManualClock {
    fn now_ms(&self) -> u64 {
        self.timestamp_ms.get()
    }
}
