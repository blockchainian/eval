use std::time::{SystemTime, UNIX_EPOCH};

use p2_kv_store::{Clock, KvStore, ManualClock, PutOptions, SystemClock};

fn read_unix_ms() -> u64 {
    let elapsed = SystemTime::now().duration_since(UNIX_EPOCH).unwrap();
    elapsed.as_millis() as u64
}

mod system_clock {
    use super::*;

    #[test]
    fn reports_unix_epoch_milliseconds() {
        let before_ms = read_unix_ms();
        let clock_ms = SystemClock.now_ms();
        let after_ms = read_unix_ms();

        assert!((before_ms..=after_ms).contains(&clock_ms));
    }

    #[test]
    fn drives_the_default_store() {
        let mut store = KvStore::new();
        let one_hour_ms = 3_600_000;

        let before_ms = read_unix_ms();
        let metadata = store
            .put_with_options("session", "token", PutOptions::new().ttl_ms(one_hour_ms))
            .unwrap();

        assert!(metadata.expires_at_ms.unwrap() >= before_ms + one_hour_ms);
        assert!(store.get("session").unwrap().is_some());
    }
}

mod manual_clock {
    use super::*;

    #[test]
    fn starts_at_the_initial_time() {
        assert_eq!(ManualClock::new(42).now_ms(), 42);
    }

    #[test]
    fn advances_and_saturates_on_overflow() {
        let clock = ManualClock::new(10);

        clock.advance_ms(5);
        assert_eq!(clock.now_ms(), 15);

        clock.advance_ms(u64::MAX);
        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn is_controlled_through_a_shared_store_reference() {
        let store = KvStore::with_clock(ManualClock::new(0));
        let shared_store = &store;

        shared_store.clock().set_ms(500);
        shared_store.clock().advance_ms(1);

        assert_eq!(shared_store.clock().now_ms(), 501);
    }

    #[test]
    fn is_controlled_through_a_clone_kept_outside_the_store() {
        let clock = ManualClock::new(0);
        let store = KvStore::with_clock(clock.clone());

        clock.set_ms(77);

        assert_eq!(store.clock().now_ms(), 77);
    }
}
