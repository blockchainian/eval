use p2_kv_store::{
    Clock, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock,
};

#[test]
fn hidden_empty_key_and_error_display() {
    let mut store = KvStore::new(ManualClock::new(100));
    assert_eq!(store.get(""), Err(StoreError::EmptyKey));
    assert_eq!(
        store.set("", b"v".to_vec(), SetOptions::default()),
        Err(StoreError::EmptyKey)
    );
    assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
    assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    assert!(store.scan_prefix("", None).is_empty());

    assert!(!StoreError::EmptyKey.to_string().is_empty());
    assert!(!StoreError::NoActiveTransaction.to_string().is_empty());
    assert!(!StoreError::KeyAlreadyExists { key: "k".into() }.to_string().is_empty());
    assert!(!StoreError::KeyNotFound { key: "k".into() }.to_string().is_empty());
    assert!(!StoreError::VersionMismatch {
        key: "k".into(),
        expected: 1,
        actual: Some(2),
    }
    .to_string()
    .is_empty());
}

#[test]
fn hidden_ttl_boundaries_and_version_reset() {
    let mut store = KvStore::new(ManualClock::new(1000));
    // ttl_ms = 0 expires immediately
    let m0 = store
        .set(
            "zero",
            b"v".to_vec(),
            SetOptions {
                ttl_ms: Some(0),
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(m0, EntryMeta { version: 1, expires_at_ms: Some(1000) });
    assert_eq!(store.get("zero").unwrap(), None);
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());

    // Normal TTL
    let m1 = store
        .set(
            "k",
            b"v1".to_vec(),
            SetOptions {
                ttl_ms: Some(50),
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(m1, EntryMeta { version: 1, expires_at_ms: Some(1050) });

    store.clock().advance(49);
    assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");
    let m2 = store.set("k", b"v2".to_vec(), SetOptions { ttl_ms: Some(10), ..Default::default() }).unwrap();
    assert_eq!(m2, EntryMeta { version: 2, expires_at_ms: Some(1059) });

    // Exact boundary: now_ms == expires_at_ms -> expired
    store.clock().set(1059);
    assert_eq!(store.get("k").unwrap(), None);
    assert_eq!(store.delete("k").unwrap(), false);
    assert_eq!(
        store.delete_if_version("k", 2),
        Err(StoreError::VersionMismatch {
            key: "k".into(),
            expected: 2,
            actual: None,
        })
    );

    // Re-creating expired key resets version to 1 and respects only_if_absent
    let m3 = store
        .set(
            "k",
            b"v3".to_vec(),
            SetOptions {
                only_if_absent: true,
                ..Default::default()
            },
        )
        .unwrap();
    assert_eq!(m3, EntryMeta { version: 1, expires_at_ms: None });

    // Saturating advance on ManualClock
    let c = ManualClock::new(u64::MAX - 5);
    c.advance(100);
    assert_eq!(c.now_ms(), u64::MAX);
}

#[test]
fn hidden_conditional_set_order_and_no_mutation_on_error() {
    let mut store = KvStore::new(ManualClock::new(0));
    // Both only_if_absent and only_if_present on absent key -> KeyNotFound (step 2 passes, step 3 fails)
    assert_eq!(
        store.set(
            "k",
            b"v".to_vec(),
            SetOptions {
                only_if_absent: true,
                only_if_present: true,
                ..Default::default()
            }
        ),
        Err(StoreError::KeyNotFound { key: "k".into() })
    );
    assert!(store.is_empty());

    store.set("k", b"v1".to_vec(), SetOptions::default()).unwrap();
    // Both on existing key -> KeyAlreadyExists (step 2 fails first)
    assert_eq!(
        store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                only_if_absent: true,
                only_if_present: true,
                expected_version: Some(99),
                ..Default::default()
            }
        ),
        Err(StoreError::KeyAlreadyExists { key: "k".into() })
    );
    // Version mismatch must not mutate
    assert_eq!(
        store.set(
            "k",
            b"v2".to_vec(),
            SetOptions {
                expected_version: Some(99),
                ..Default::default()
            }
        ),
        Err(StoreError::VersionMismatch {
            key: "k".into(),
            expected: 99,
            actual: Some(1),
        })
    );
    assert_eq!(store.get("k").unwrap().unwrap().value, b"v1");
    assert_eq!(store.get("k").unwrap().unwrap().meta.version, 1);
}

#[test]
fn hidden_nested_transactions_scan_len_and_purge() {
    let mut store = KvStore::new(ManualClock::new(100));
    assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
    assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));

    store.set("a:1", b"base1".to_vec(), SetOptions::default()).unwrap();
    store.set("a:2", b"base2".to_vec(), SetOptions::default()).unwrap();
    store
        .set(
            "a:exp",
            b"exp".to_vec(),
            SetOptions {
                ttl_ms: Some(10),
                ..Default::default()
            },
        )
        .unwrap();

    // Depth 1
    store.begin();
    assert_eq!(store.tx_depth(), 1);
    assert_eq!(store.delete("a:1").unwrap(), true);
    assert_eq!(store.delete("a:1").unwrap(), false); // already deleted in tx
    store.set("a:3", b"tx1".to_vec(), SetOptions::default()).unwrap();

    // Depth 2
    store.begin();
    assert_eq!(store.tx_depth(), 2);
    // Re-create a:1 inside depth 2 -> version must be 1
    let m = store.set("a:1", b"tx2".to_vec(), SetOptions::default()).unwrap();
    assert_eq!(m.version, 1);
    store
        .set(
            "a:tx2exp",
            b"tmp".to_vec(),
            SetOptions {
                ttl_ms: Some(5),
                ..Default::default()
            },
        )
        .unwrap();

    // Advance time so a:exp (110) and a:tx2exp (105) expire
    store.clock().advance(20);
    // scan_prefix sees a:1 (tx2), a:2 (base2), a:3 (tx1) in order, no duplicates, no expired
    let scanned = store.scan_prefix("a:", None);
    let keys: Vec<&str> = scanned.iter().map(|e| e.key.as_str()).collect();
    assert_eq!(keys, vec!["a:1", "a:2", "a:3"]);
    assert_eq!(store.len(), 3);
    assert_eq!(store.scan_prefix("a:", Some(0)).len(), 0);
    assert_eq!(store.scan_prefix("a:", Some(2)).len(), 2);

    // purge_expired inside tx depth 2 purges only innermost layer (a:tx2exp)
    assert_eq!(store.purge_expired(), 1);

    // Depth 3: modify and rollback
    store.begin();
    store.set("a:2", b"tx3".to_vec(), SetOptions::default()).unwrap();
    store.rollback().unwrap();
    assert_eq!(store.get("a:2").unwrap().unwrap().value, b"base2");

    // Commit depth 2 into depth 1, then rollback depth 1 -> base untouched!
    store.commit().unwrap();
    assert_eq!(store.tx_depth(), 1);
    assert_eq!(store.get("a:1").unwrap().unwrap().value, b"tx2");

    store.rollback().unwrap();
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(store.get("a:1").unwrap().unwrap().value, b"base1");
    assert_eq!(store.get("a:3").unwrap(), None);
    // Base still has expired a:exp; purge_expired at depth 0 removes it
    assert_eq!(store.purge_expired(), 1);
    assert_eq!(store.purge_expired(), 0);

    // SystemClock sanity
    assert!(SystemClock.now_ms() > 0);
}
