use std::time::{SystemTime, UNIX_EPOCH};

use p2_kv_store::{Clock, KvStore, ManualClock, SystemClock};

mod system_clock {
    use super::*;

    fn read_unix_millis() -> u64 {
        let since_epoch = SystemTime::now().duration_since(UNIX_EPOCH).unwrap();
        since_epoch.as_millis() as u64
    }

    #[test]
    fn reports_unix_epoch_milliseconds() {
        let before_millis = read_unix_millis();
        let clock_millis = SystemClock.now_millis();
        let after_millis = read_unix_millis();

        assert!((before_millis..=after_millis).contains(&clock_millis));
    }

    #[test]
    fn is_the_default_for_a_new_store() {
        let mut store = KvStore::new();
        store.set("a", "1").unwrap();

        assert!(store.clock().now_millis() > 0);
        assert_eq!(store.len(), 1);
    }
}

mod manual_clock {
    use super::*;

    #[test]
    fn is_controlled_through_a_shared_store_reference() {
        let store = KvStore::with_clock(ManualClock::new(10));
        let shared_store = &store;
        assert_eq!(shared_store.clock().now_millis(), 10);

        shared_store.clock().advance(5);
        assert_eq!(shared_store.clock().now_millis(), 15);

        shared_store.clock().set(3);
        assert_eq!(shared_store.clock().now_millis(), 3);
    }

    #[test]
    fn saturates_when_advanced_past_the_maximum() {
        let clock = ManualClock::new(u64::MAX - 1);

        clock.advance(10);

        assert_eq!(clock.now_millis(), u64::MAX);
    }
}
