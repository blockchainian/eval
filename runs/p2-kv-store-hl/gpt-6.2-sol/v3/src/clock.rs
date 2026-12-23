use std::cell::Cell;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Default)]
pub(crate) struct Clock {
    manual_time: Cell<Option<u64>>,
}

impl Clock {
    pub(crate) fn now_ms(&self) -> u64 {
        self.manual_time.get().unwrap_or_else(|| {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_or(0, |elapsed| {
                    u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX)
                })
        })
    }

    pub(crate) fn set_time(&self, timestamp_ms: u64) {
        self.manual_time.set(Some(timestamp_ms));
    }

    pub(crate) fn advance_time(&self, elapsed_ms: u64) -> u64 {
        let timestamp_ms = self.now_ms().saturating_add(elapsed_ms);
        self.set_time(timestamp_ms);
        timestamp_ms
    }
}
