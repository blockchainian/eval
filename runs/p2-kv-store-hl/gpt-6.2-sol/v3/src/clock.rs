use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};

/// A clock shared by all of its clones.
#[derive(Clone, Debug)]
pub struct ManualClock {
    timestamp_ms: Arc<Mutex<u64>>,
}

impl ManualClock {
    pub fn new(timestamp_ms: u64) -> Self {
        Self {
            timestamp_ms: Arc::new(Mutex::new(timestamp_ms)),
        }
    }

    pub fn now_ms(&self) -> u64 {
        *self.timestamp_ms.lock().unwrap()
    }

    pub fn set(&self, timestamp_ms: u64) {
        *self.timestamp_ms.lock().unwrap() = timestamp_ms;
    }

    /// Advance the clock and return the resulting timestamp in milliseconds.
    pub fn advance(&self, delta_ms: u64) -> u64 {
        let mut timestamp = self.timestamp_ms.lock().unwrap();
        *timestamp = timestamp.saturating_add(delta_ms);
        *timestamp
    }
}

#[derive(Debug, Default)]
pub(crate) enum Clock {
    #[default]
    System,
    Manual(ManualClock),
}

impl Clock {
    pub(crate) fn now_ms(&self) -> u64 {
        match self {
            Self::System => SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_or(0, |elapsed| {
                    u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX)
                }),
            Self::Manual(clock) => clock.now_ms(),
        }
    }
}
