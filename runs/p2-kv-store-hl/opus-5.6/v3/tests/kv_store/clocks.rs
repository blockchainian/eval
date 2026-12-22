use std::time::{SystemTime, UNIX_EPOCH};

use p2_kv_store::{Clock, KvStore, ManualClock, SystemClock};

use crate::support::{put_with_ttl, store_at};

mod manual_clock {
    use super::*;

    #[test]
    fn starts_at_the_given_time() {
        let clock = ManualClock::new(1_234);

        assert_eq!(clock.now_ms(), 1_234);
    }

    #[test]
    fn advances_by_the_given_duration() {
        let clock = ManualClock::new(1_000);

        clock.advance_ms(250);

        assert_eq!(clock.now_ms(), 1_250);
    }

    #[test]
    fn advance_saturates_at_the_maximum_time() {
        let clock = ManualClock::new(u64::MAX - 1);

        clock.advance_ms(10);

        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn can_be_set_to_an_earlier_time() {
        let clock = ManualClock::new(1_000);

        clock.set_ms(10);

        assert_eq!(clock.now_ms(), 10);
    }

    #[test]
    fn clone_kept_outside_the_store_controls_its_time() {
        let clock = ManualClock::new(0);
        let mut store = KvStore::with_clock(clock.clone());
        put_with_ttl(&mut store, "key", "value", 100);

        clock.advance_ms(100);

        assert_eq!(store.clock().now_ms(), 100);
        assert_eq!(store.get("key"), Ok(None));
    }
}

#[test]
fn queries_and_clock_control_need_only_shared_access() {
    let mut store = store_at(0);
    put_with_ttl(&mut store, "key", "value", 100);
    let shared_store: &KvStore<ManualClock> = &store;

    let entry_before_expiration = shared_store.get("key").unwrap();
    shared_store.clock().advance_ms(100);

    assert!(entry_before_expiration.is_some());
    assert_eq!(shared_store.get("key"), Ok(None));
    assert!(shared_store.scan_prefix("", None).is_empty());
    assert_eq!(shared_store.len(), 0);
    assert!(shared_store.is_empty());
    assert_eq!(shared_store.transaction_depth(), 0);
}

#[test]
fn default_store_runs_on_unix_epoch_milliseconds() {
    let store = KvStore::<SystemClock>::new();

    let before_ms = read_unix_time_ms();
    let store_time_ms = u128::from(store.clock().now_ms());
    let after_ms = read_unix_time_ms();

    assert!((before_ms..=after_ms).contains(&store_time_ms));
}

fn read_unix_time_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_millis()
}
