use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

/// Source of millisecond timestamps for expiration and metadata tracking.
pub trait Clock {
    fn now_ms(&self) -> u64;
}

/// Clock backed by `std::time::SystemTime`.
#[derive(Debug, Clone, Copy, Default)]
pub struct SystemClock;

impl Clock for SystemClock {
    fn now_ms(&self) -> u64 {
        let elapsed = match SystemTime::now().duration_since(UNIX_EPOCH) {
            Ok(duration) => duration,
            Err(_) => {
                return 0;
            }
        };

        u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX)
    }
}

/// Deterministic, thread-safe clock for tests and controlled time progression.
#[derive(Debug, Clone)]
pub struct ManualClock {
    now_ms: Arc<AtomicU64>,
}

impl ManualClock {
    pub fn new(initial_ms: u64) -> Self {
        Self {
            now_ms: Arc::new(AtomicU64::new(initial_ms)),
        }
    }

    pub fn advance(&self, delta_ms: u64) -> u64 {
        let previous = self
            .now_ms
            .fetch_update(Ordering::SeqCst, Ordering::SeqCst, |current| {
                Some(current.saturating_add(delta_ms))
            })
            .expect("fetch_update closure always returns Some");

        previous.saturating_add(delta_ms)
    }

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

#[cfg(test)]
mod tests {
    use super::{Clock, ManualClock, SystemClock};

    mod system_clock {
        use super::*;

        #[test]
        fn returns_current_unix_epoch_millis() {
            let clock = SystemClock;

            let first = clock.now_ms();
            let second = clock.now_ms();

            assert!(first > 0);
            assert!(second >= first);
        }
    }

    mod manual_clock {
        use super::*;
        use std::thread;

        #[test]
        fn defaults_to_zero_and_supports_set() {
            let clock = ManualClock::default();

            assert_eq!(clock.now_ms(), 0);

            clock.set(1_234);

            assert_eq!(clock.now_ms(), 1_234);
        }

        #[test]
        fn advances_and_saturates_at_u64_max() {
            let clock = ManualClock::new(100);

            let after_first = clock.advance(50);

            assert_eq!(after_first, 150);
            assert_eq!(clock.now_ms(), 150);

            let saturated = clock.advance(u64::MAX);

            assert_eq!(saturated, u64::MAX);
            assert_eq!(clock.now_ms(), u64::MAX);
        }

        #[test]
        fn shares_state_across_clones_and_threads() {
            let clock = ManualClock::new(10);
            let worker_clock = clock.clone();

            let handle = thread::spawn(move || {
                worker_clock.advance(25);
            });

            handle.join().expect("worker thread panicked");

            assert_eq!(clock.now_ms(), 35);
        }
    }
}
