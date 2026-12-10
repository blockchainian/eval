use std::error::Error;

use p2_kv_store::{
    Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

fn new_store(initial_ms: u64) -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(initial_ms))
}

#[test]
fn basic_set_get_overwrite_delete_len() {
    let mut store = new_store(1000);
    assert!(store.is_empty());
    assert_eq!(store.len(), 0);
    assert_eq!(store.get("missing").unwrap(), None);

    let meta1 = store
        .set("k1", b"v1".to_vec(), SetOptions::default())
        .unwrap();
    assert_eq!(
        meta1,
        EntryMeta {
            version: 1,
            expires_at_ms: None
        }
    );
    assert!(!store.is_empty());
    assert_eq!(store.len(), 1);
    assert_eq!(
        store.get("k1").unwrap(),
        Some(Entry {
            key: "k1".to_string(),
            value: b"v1".to_vec(),
            meta: meta1,
        })
    );

    let meta2 = store
        .set("k1", b"v2".to_vec(), SetOptions::default())
        .unwrap();
    assert_eq!(meta2.version, 2);
    assert_eq!(store.len(), 1);
    assert_eq!(store.get("k1").unwrap().unwrap().value, b"v2");

    assert!(store.delete("k1").unwrap());
    assert!(!store.delete("k1").unwrap());
    assert_eq!(store.get("k1").unwrap(), None);
    assert!(store.is_empty());
    assert_eq!(store.len(), 0);

    // Re-creating after delete resets version to 1.
    let meta3 = store
        .set("k1", b"v3".to_vec(), SetOptions::default())
        .unwrap();
    assert_eq!(meta3.version, 1);
}

#[test]
fn empty_key_rejected() {
    let mut store = new_store(1000);

    assert_eq!(store.get(""), Err(StoreError::EmptyKey));
    assert_eq!(
        store.set("", b"val".to_vec(), SetOptions::default()),
        Err(StoreError::EmptyKey)
    );
    assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
    assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));

    // Empty key must fail before conditional checks.
    assert_eq!(
        store.set(
            "",
            b"val".to_vec(),
            SetOptions {
                only_if_present: true,
                expected_version: Some(1),
                ..Default::default()
            }
        ),
        Err(StoreError::EmptyKey)
    );
}

#[test]
fn ttl_expiration_boundaries_and_purge() {
    let mut store = new_store(1000);

    let meta = store
        .set(
            "temp",
            b"hello".to_vec(),
            SetOptions {
                ttl_ms: Some(500),
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(meta.version, 1);
    assert_eq!(meta.expires_at_ms, Some(1500));

    // Just before expiration.
    store.clock().set(1499);
    assert!(store.get("temp").unwrap().is_some());
    assert_eq!(store.len(), 1);
    assert!(!store.is_empty());
    assert_eq!(store.purge_expired(), 0);

    // Exact expiration boundary: now_ms == expires_at_ms -> expired.
    store.clock().advance(1);
    assert_eq!(store.clock().now_ms(), 1500);
    assert_eq!(store.get("temp").unwrap(), None);
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
    assert!(!store.delete("temp").unwrap());

    // Purge removes the expired entry from base.
    assert_eq!(store.purge_expired(), 1);
    assert_eq!(store.purge_expired(), 0);

    // Immediate expiration with ttl_ms: Some(0).
    let zero_meta = store
        .set(
            "instant",
            b"gone".to_vec(),
            SetOptions {
                ttl_ms: Some(0),
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(zero_meta.version, 1);
    assert_eq!(zero_meta.expires_at_ms, Some(1500));
    assert_eq!(store.get("instant").unwrap(), None);
    assert_eq!(store.len(), 0);
    assert_eq!(store.purge_expired(), 1);

    // Re-creating an expired key (even before purge) resets version to 1.
    store
        .set(
            "recreate",
            b"v1".to_vec(),
            SetOptions {
                ttl_ms: Some(100),
                ..Default::default()
            },
        )
        .unwrap();
    store
        .set(
            "recreate",
            b"v2".to_vec(),
            SetOptions {
                ttl_ms: Some(100),
                ..Default::default()
            },
        )
        .unwrap();
    store.clock().advance(100);
    assert_eq!(store.get("recreate").unwrap(), None);

    let recreated = store
        .set("recreate", b"v3".to_vec(), SetOptions::default())
        .unwrap();
    assert_eq!(recreated.version, 1);
    assert_eq!(recreated.expires_at_ms, None);
    assert_eq!(store.get("recreate").unwrap().unwrap().value, b"v3");
}

#[test]
fn ttl_saturating_add_and_manual_clock_saturation() {
    let mut store = new_store(u64::MAX - 10);
    let meta = store
        .set(
            "k",
            b"v".to_vec(),
            SetOptions {
                ttl_ms: Some(100),
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(meta.expires_at_ms, Some(u64::MAX));

    store.clock().advance(50);
    assert_eq!(store.clock().now_ms(), u64::MAX);
    // At now == u64::MAX == expires_at_ms, it is expired.
    assert_eq!(store.get("k").unwrap(), None);
}

#[test]
fn conditional_set_options() {
    let mut store = new_store(100);

    // only_if_present on absent key fails.
    assert_eq!(
        store.set(
            "k",
            b"v1".to_vec(),
            SetOptions {
                only_if_present: true,
                ..Default::default()
            }
        ),
        Err(StoreError::KeyNotFound {
            key: "k".to_string()
        })
    );
    assert!(store.is_empty());

    // expected_version on absent key fails with actual: None.
    assert_eq!(
        store.set(
            "k",
            b"v1".to_vec(),
            SetOptions {
                expected_version: Some(1),
                ..Default::default()
            }
        ),
        Err(StoreError::VersionMismatch {
            key: "k".to_string(),
            expected: 1,
            actual: None,
        })
    );

    // Both only_if_absent and only_if_present on absent key -> KeyNotFound.
    assert_eq!(
        store.set(
            "k",
            b"v1".to_vec(),
            SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..Default::default()
            }
        ),
        Err(StoreError::KeyNotFound {
            key: "k".to_string()
        })
    );

    // only_if_absent succeeds on absent key.
    let meta1 = store
        .set(
            "k",
            b"v1".to_vec(),
            SetOptions {
                only_if_absent: true,
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(meta1.version, 1);

    // only_if_absent fails on live key without mutating.
    assert_eq!(
        store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                only_if_absent: true,
                ..Default::default()
            }
        ),
        Err(StoreError::KeyAlreadyExists {
            key: "k".to_string()
        })
    );
    assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");

    // Both only_if_absent and only_if_present on live key -> KeyAlreadyExists (checked first).
    assert_eq!(
        store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..Default::default()
            }
        ),
        Err(StoreError::KeyAlreadyExists {
            key: "k".to_string()
        })
    );

    // expected_version mismatch on live key.
    assert_eq!(
        store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                only_if_present: true,
                expected_version: Some(99),
                ..Default::default()
            }
        ),
        Err(StoreError::VersionMismatch {
            key: "k".to_string(),
            expected: 99,
            actual: Some(1),
        })
    );
    assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");

    // only_if_present + matching expected_version succeeds.
    let meta2 = store
        .set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                only_if_present: true,
                expected_version: Some(1),
                ttl_ms: Some(50),
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(meta2.version, 2);

    // Expire the key: conditional checks must treat it as absent.
    store.clock().advance(50);

    assert_eq!(
        store.set(
            "k",
            b"v3".to_vec(),
            SetOptions {
                only_if_present: true,
                ..Default::default()
            }
        ),
        Err(StoreError::KeyNotFound {
            key: "k".to_string()
        })
    );
    assert_eq!(
        store.set(
            "k",
            b"v3".to_vec(),
            SetOptions {
                expected_version: Some(2),
                ..Default::default()
            }
        ),
        Err(StoreError::VersionMismatch {
            key: "k".to_string(),
            expected: 2,
            actual: None,
        })
    );

    let meta3 = store
        .set(
            "k",
            b"v3".to_vec(),
            SetOptions {
                only_if_absent: true,
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(meta3.version, 1);
    assert_eq!(store.get("k").unwrap().unwrap().value, b"v3");
}

#[test]
fn delete_if_version_behavior() {
    let mut store = new_store(100);

    // Absent key.
    assert_eq!(
        store.delete_if_version("k", 1),
        Err(StoreError::VersionMismatch {
            key: "k".to_string(),
            expected: 1,
            actual: None,
        })
    );

    store
        .set(
            "k",
            b"v1".to_vec(),
            SetOptions {
                ttl_ms: Some(200),
                ..Default::default()
            },
        )
        .unwrap();
    store
        .set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                ttl_ms: Some(200),
                ..Default::default()
            },
        )
        .unwrap();

    // Mismatched version does not delete.
    assert_eq!(
        store.delete_if_version("k", 1),
        Err(StoreError::VersionMismatch {
            key: "k".to_string(),
            expected: 1,
            actual: Some(2),
        })
    );
    assert!(store.get("k").unwrap().is_some());

    // Matching version deletes and returns Ok(true).
    assert!(store.delete_if_version("k", 2).unwrap());
    assert_eq!(store.get("k").unwrap(), None);

    // Expired key returns VersionMismatch with actual: None.
    store
        .set(
            "exp",
            b"v1".to_vec(),
            SetOptions {
                ttl_ms: Some(10),
                ..Default::default()
            },
        )
        .unwrap();
    store.clock().advance(10);
    assert_eq!(
        store.delete_if_version("exp", 1),
        Err(StoreError::VersionMismatch {
            key: "exp".to_string(),
            expected: 1,
            actual: None,
        })
    );
}

#[test]
fn scan_prefix_ordering_limits_ttl_and_transactions() {
    let mut store = new_store(500);
    store
        .set("user:3", b"c".to_vec(), SetOptions::default())
        .unwrap();
    store
        .set("user:1", b"a".to_vec(), SetOptions::default())
        .unwrap();
    store
        .set(
            "user:2",
            b"b".to_vec(),
            SetOptions {
                ttl_ms: Some(10),
                ..Default::default()
            },
        )
        .unwrap();
    store
        .set("item:1", b"x".to_vec(), SetOptions::default())
        .unwrap();

    // Expire user:2.
    store.clock().advance(10);

    // Empty prefix scans all live keys in lexicographical order.
    let all: Vec<String> = store
        .scan_prefix("", None)
        .into_iter()
        .map(|e| e.key)
        .collect();
    assert_eq!(all, vec!["item:1", "user:1", "user:3"]);

    // Specific prefix.
    let users: Vec<String> = store
        .scan_prefix("user:", None)
        .into_iter()
        .map(|e| e.key)
        .collect();
    assert_eq!(users, vec!["user:1", "user:3"]);

    // Limits.
    assert!(store.scan_prefix("user:", Some(0)).is_empty());
    let limited: Vec<String> = store
        .scan_prefix("user:", Some(1))
        .into_iter()
        .map(|e| e.key)
        .collect();
    assert_eq!(limited, vec!["user:1"]);

    // Transactional modifications: insert, update, delete, no duplicates.
    store.begin();
    store.delete("user:1").unwrap();
    store
        .set("user:3", b"c_updated".to_vec(), SetOptions::default())
        .unwrap();
    store
        .set("user:0", b"zero".to_vec(), SetOptions::default())
        .unwrap();
    store
        .set(
            "user:4",
            b"soon_expired".to_vec(),
            SetOptions {
                ttl_ms: Some(5),
                ..Default::default()
            },
        )
        .unwrap();

    store.clock().advance(5);

    let tx_users = store.scan_prefix("user:", None);
    let keys: Vec<&str> = tx_users.iter().map(|e| e.key.as_str()).collect();
    assert_eq!(keys, vec!["user:0", "user:3"]);
    assert_eq!(tx_users[1].value, b"c_updated");
    assert_eq!(tx_users[1].meta.version, 2);

    assert_eq!(store.scan_prefix("user:", Some(1)).len(), 1);
    assert_eq!(store.scan_prefix("user:", Some(0)).len(), 0);

    store.rollback().unwrap();
    let after_rb: Vec<String> = store
        .scan_prefix("user:", None)
        .into_iter()
        .map(|e| e.key)
        .collect();
    assert_eq!(after_rb, vec!["user:1", "user:3"]);
}

#[test]
fn transactions_single_and_nested() {
    let mut store = new_store(1000);
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
    assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));

    store
        .set("base", b"orig".to_vec(), SetOptions::default())
        .unwrap();
    store
        .set("del_me", b"bye".to_vec(), SetOptions::default())
        .unwrap();

    // Depth 1: read-your-writes and shadowing deletes.
    store.begin();
    assert_eq!(store.tx_depth(), 1);
    store
        .set("base", b"tx1".to_vec(), SetOptions::default())
        .unwrap();
    assert!(store.delete("del_me").unwrap());
    assert!(!store.delete("del_me").unwrap());
    store
        .set("tx1_only", b"1".to_vec(), SetOptions::default())
        .unwrap();

    assert_eq!(store.get("base").unwrap().unwrap().value, b"tx1");
    assert_eq!(store.get("base").unwrap().unwrap().meta.version, 2);
    assert_eq!(store.get("del_me").unwrap(), None);
    assert_eq!(store.len(), 2);

    // Depth 2: inner commit + outer rollback.
    store.begin();
    assert_eq!(store.tx_depth(), 2);
    store
        .set("tx2_only", b"2".to_vec(), SetOptions::default())
        .unwrap();
    store
        .set("base", b"tx2".to_vec(), SetOptions::default())
        .unwrap();
    assert_eq!(store.get("base").unwrap().unwrap().meta.version, 3);
    assert_eq!(store.len(), 3);

    // Depth 3: inner rollback + middle commit + outer rollback.
    store.begin();
    assert_eq!(store.tx_depth(), 3);
    store
        .set("tx3_only", b"3".to_vec(), SetOptions::default())
        .unwrap();
    store.delete("tx1_only").unwrap();
    assert_eq!(store.get("tx1_only").unwrap(), None);
    assert_eq!(store.len(), 3);

    store.rollback().unwrap(); // rollback depth 3
    assert_eq!(store.tx_depth(), 2);
    assert_eq!(store.get("tx3_only").unwrap(), None);
    assert_eq!(store.get("tx1_only").unwrap().unwrap().value, b"1");

    store.commit().unwrap(); // commit depth 2 -> depth 1
    assert_eq!(store.tx_depth(), 1);
    assert_eq!(store.get("tx2_only").unwrap().unwrap().value, b"2");
    assert_eq!(store.get("base").unwrap().unwrap().value, b"tx2");

    store.rollback().unwrap(); // rollback depth 1 -> base restored
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(store.get("base").unwrap().unwrap().value, b"orig");
    assert_eq!(store.get("base").unwrap().unwrap().meta.version, 1);
    assert_eq!(store.get("del_me").unwrap().unwrap().value, b"bye");
    assert_eq!(store.get("tx1_only").unwrap(), None);
    assert_eq!(store.get("tx2_only").unwrap(), None);
    assert_eq!(store.len(), 2);

    // Full nested commit: depth 3 -> 2 -> 1 -> base.
    store.begin();
    store
        .set("a", b"1".to_vec(), SetOptions::default())
        .unwrap();
    store.begin();
    store
        .set("b", b"2".to_vec(), SetOptions::default())
        .unwrap();
    store.begin();
    store
        .set("c", b"3".to_vec(), SetOptions::default())
        .unwrap();
    store.delete("del_me").unwrap();
    store.commit().unwrap();
    store.commit().unwrap();
    store.commit().unwrap();
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(store.get("a").unwrap().unwrap().value, b"1");
    assert_eq!(store.get("b").unwrap().unwrap().value, b"2");
    assert_eq!(store.get("c").unwrap().unwrap().value, b"3");
    assert_eq!(store.get("del_me").unwrap(), None);
    assert_eq!(store.len(), 4);
}

#[test]
fn purge_expired_inside_transaction() {
    let mut store = new_store(1000);
    store
        .set(
            "base_exp",
            b"old".to_vec(),
            SetOptions {
                ttl_ms: Some(10),
                ..Default::default()
            },
        )
        .unwrap();
    store
        .set("base_live", b"live".to_vec(), SetOptions::default())
        .unwrap();

    store.begin();
    store
        .set(
            "tx_only_exp",
            b"temp".to_vec(),
            SetOptions {
                ttl_ms: Some(10),
                ..Default::default()
            },
        )
        .unwrap();
    // Shadowing a live base key with an expiring tx write.
    store
        .set(
            "base_live",
            b"override".to_vec(),
            SetOptions {
                ttl_ms: Some(10),
                ..Default::default()
            },
        )
        .unwrap();

    store.clock().advance(10);

    // Only removes expired entries from innermost tx layer (2 entries), not base_exp.
    assert_eq!(store.purge_expired(), 2);
    assert_eq!(store.purge_expired(), 0);

    // base_live must remain invisible (not resurrected) inside the transaction.
    assert_eq!(store.get("base_live").unwrap(), None);
    assert_eq!(store.get("tx_only_exp").unwrap(), None);

    store.commit().unwrap();
    assert_eq!(store.get("base_live").unwrap(), None);
    // base_exp was untouched by the inner purge and is now purged from base.
    assert_eq!(store.purge_expired(), 1);
}

#[test]
fn system_clock_and_error_display() {
    fn assert_send_sync<T: Send + Sync>() {}
    assert_send_sync::<SystemClock>();
    assert_send_sync::<ManualClock>();

    let clock = SystemClock;
    let now = clock.now_ms();
    assert!(now > 0);
    let store = KvStore::new(clock);
    assert!(store.clock().now_ms() >= now);

    let errors: Vec<StoreError> = vec![
        StoreError::EmptyKey,
        StoreError::NoActiveTransaction,
        StoreError::VersionMismatch {
            key: "k".to_string(),
            expected: 2,
            actual: Some(1),
        },
        StoreError::VersionMismatch {
            key: "k".to_string(),
            expected: 2,
            actual: None,
        },
        StoreError::KeyAlreadyExists {
            key: "k".to_string(),
        },
        StoreError::KeyNotFound {
            key: "k".to_string(),
        },
    ];

    for err in errors {
        let msg = err.to_string();
        assert!(!msg.is_empty());
        let _: &dyn Error = &err;
    }
}
