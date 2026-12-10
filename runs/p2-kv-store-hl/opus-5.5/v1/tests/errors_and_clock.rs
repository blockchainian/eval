use p2_kv_store::{Clock, KvError, ManualClock, Store, SystemClock, WriteOptions};

// 2020-01-01T00:00:00Z in Unix epoch milliseconds.
const JAN_1_2020_MS: u64 = 1_577_836_800_000;

mod system_clock {
    use super::*;

    #[test]
    fn report_time_after_2020() {
        let now = SystemClock.now_ms();

        assert!(now > JAN_1_2020_MS, "system clock reported {now}");
    }

    #[test]
    fn never_go_backwards_between_reads() {
        let clock = SystemClock;

        let first = clock.now_ms();
        let second = clock.now_ms();

        assert!(second >= first, "clock went from {first} to {second}");
    }

    #[test]
    fn drive_store_created_with_new() {
        let mut store = Store::new();

        let meta = store.set("alpha", b"one".to_vec()).unwrap();

        assert_eq!(meta.version, 1);
        assert_eq!(store.get("alpha").unwrap().unwrap().value, b"one".to_vec());
        assert!(store.clock().now_ms() > JAN_1_2020_MS);
    }

    #[test]
    fn base_ttl_on_system_time() {
        let mut store = Store::new();
        let before = store.clock().now_ms();

        let meta = store
            .set_with("alpha", b"one".to_vec(), WriteOptions::new().ttl(60_000))
            .unwrap();

        let after = store.clock().now_ms();
        let expires_at = meta.expires_at.unwrap();
        assert!(expires_at >= before + 60_000);
        assert!(expires_at <= after + 60_000);
        assert!(store.get("alpha").unwrap().is_some());
    }
}

mod manual_clock {
    use super::*;

    #[test]
    fn start_at_given_time() {
        let clock = ManualClock::new(42);

        assert_eq!(clock.now_ms(), 42);
    }

    #[test]
    fn start_at_zero_by_default() {
        let clock = ManualClock::default();

        assert_eq!(clock.now_ms(), 0);
    }

    #[test]
    fn advance_by_given_amount() {
        let clock = ManualClock::new(1_000);

        clock.advance(250);
        clock.advance(750);

        assert_eq!(clock.now_ms(), 2_000);
    }

    #[test]
    fn saturate_advance_at_max() {
        let clock = ManualClock::new(u64::MAX - 10);

        clock.advance(100);

        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn stay_at_max_when_advanced_further() {
        let clock = ManualClock::new(u64::MAX);

        clock.advance(u64::MAX);

        assert_eq!(clock.now_ms(), u64::MAX);
    }

    #[test]
    fn set_to_given_time() {
        let clock = ManualClock::new(1_000);

        clock.set(5_000);
        assert_eq!(clock.now_ms(), 5_000);

        clock.set(10);
        assert_eq!(clock.now_ms(), 10);
    }

    #[test]
    fn control_store_time_through_clock_reference() {
        let store = Store::with_clock(ManualClock::new(1_000));

        store.clock().advance(500);
        assert_eq!(store.clock().now_ms(), 1_500);

        store.clock().set(9_000);
        assert_eq!(store.clock().now_ms(), 9_000);
    }

    #[test]
    fn expire_entry_when_advanced_through_store() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        let meta = store
            .set_with("alpha", b"one".to_vec(), WriteOptions::new().ttl(100))
            .unwrap();
        assert_eq!(meta.expires_at, Some(1_100));

        store.clock().advance(99);
        assert!(store.get("alpha").unwrap().is_some());

        store.clock().advance(1);
        assert_eq!(store.get("alpha"), Ok(None));
    }

    #[test]
    fn revive_entry_when_set_back_through_store() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store
            .set_with("alpha", b"one".to_vec(), WriteOptions::new().ttl(100))
            .unwrap();

        store.clock().set(2_000);
        assert_eq!(store.get("alpha"), Ok(None));

        store.clock().set(1_050);
        assert!(store.get("alpha").unwrap().is_some());
    }

    #[test]
    fn saturate_expiry_with_huge_ttl() {
        let mut store = Store::with_clock(ManualClock::new(1_000));

        let meta = store
            .set_with("alpha", b"one".to_vec(), WriteOptions::new().ttl(u64::MAX))
            .unwrap();

        assert_eq!(meta.expires_at, Some(u64::MAX));
        assert!(store.get("alpha").unwrap().is_some());
    }
}

mod error_display {
    use super::*;

    #[test]
    fn describe_empty_key() {
        let message = KvError::EmptyKey.to_string();

        assert!(message.contains("empty"), "message: {message}");
    }

    #[test]
    fn describe_no_active_transaction() {
        let message = KvError::NoActiveTransaction.to_string();

        assert!(message.contains("transaction"), "message: {message}");
    }

    #[test]
    fn describe_version_mismatch_with_actual_version() {
        let error = KvError::VersionMismatch {
            key: "user:42".to_string(),
            expected: 3,
            actual: Some(5),
        };

        let message = error.to_string();

        assert!(message.contains("user:42"), "message: {message}");
        assert!(message.contains('3'), "message: {message}");
        assert!(message.contains('5'), "message: {message}");
        assert!(!message.contains("absent"), "message: {message}");
    }

    #[test]
    fn describe_version_mismatch_with_absent_key() {
        let error = KvError::VersionMismatch {
            key: "user:42".to_string(),
            expected: 7,
            actual: None,
        };

        let message = error.to_string();

        assert!(message.contains("user:42"), "message: {message}");
        assert!(message.contains('7'), "message: {message}");
        assert!(message.contains("absent"), "message: {message}");
    }

    #[test]
    fn describe_key_already_exists() {
        let error = KvError::KeyAlreadyExists {
            key: "user:42".to_string(),
        };

        let message = error.to_string();

        assert!(message.contains("user:42"), "message: {message}");
        assert!(message.contains("exists"), "message: {message}");
    }

    #[test]
    fn describe_key_not_found() {
        let error = KvError::KeyNotFound {
            key: "user:42".to_string(),
        };

        let message = error.to_string();

        assert!(message.contains("user:42"), "message: {message}");
        assert!(message.contains("not found"), "message: {message}");
    }

    #[test]
    fn distinguish_every_variant_by_message() {
        let messages = [
            KvError::EmptyKey.to_string(),
            KvError::NoActiveTransaction.to_string(),
            KvError::VersionMismatch {
                key: "k".to_string(),
                expected: 1,
                actual: Some(2),
            }
            .to_string(),
            KvError::KeyAlreadyExists {
                key: "k".to_string(),
            }
            .to_string(),
            KvError::KeyNotFound {
                key: "k".to_string(),
            }
            .to_string(),
        ];

        for (i, left) in messages.iter().enumerate() {
            assert!(!left.is_empty());
            for right in &messages[i + 1..] {
                assert_ne!(left, right);
            }
        }
    }

    #[test]
    fn report_store_errors_with_context() {
        let mut store = Store::with_clock(ManualClock::new(1_000));
        store.set("order:9", b"paid".to_vec()).unwrap();

        let mismatch = store.delete_if_version("order:9", 4).unwrap_err();
        let exists = store
            .set_with("order:9", b"x".to_vec(), WriteOptions::new().if_absent())
            .unwrap_err();
        let missing = store
            .set_with("order:10", b"x".to_vec(), WriteOptions::new().if_present())
            .unwrap_err();

        assert_eq!(
            mismatch,
            KvError::VersionMismatch {
                key: "order:9".to_string(),
                expected: 4,
                actual: Some(1),
            }
        );
        assert!(mismatch.to_string().contains("order:9"));
        assert!(exists.to_string().contains("order:9"));
        assert!(missing.to_string().contains("order:10"));
    }
}

mod error_trait {
    use super::*;

    #[test]
    fn implement_std_error() {
        let error: Box<dyn std::error::Error> = Box::new(KvError::KeyNotFound {
            key: "alpha".to_string(),
        });

        assert!(error.to_string().contains("alpha"));
        assert!(error.source().is_none());
    }

    #[test]
    fn convert_through_question_mark() {
        fn rollback_without_transaction() -> Result<(), Box<dyn std::error::Error>> {
            let mut store = Store::with_clock(ManualClock::new(0));
            store.rollback()?;
            Ok(())
        }

        let error = rollback_without_transaction().unwrap_err();

        assert_eq!(error.to_string(), KvError::NoActiveTransaction.to_string());
    }

    #[test]
    fn format_debug_output() {
        let error = KvError::KeyAlreadyExists {
            key: "alpha".to_string(),
        };

        let debug = format!("{error:?}");

        assert!(debug.contains("KeyAlreadyExists"));
        assert!(debug.contains("alpha"));
    }
}
