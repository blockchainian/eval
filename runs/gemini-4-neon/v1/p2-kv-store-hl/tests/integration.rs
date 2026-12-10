use std::error::Error;

use p2_kv_store::{Clock, Entry, KvError, KvStore, ManualClock, PutOptions, SystemClock};

fn assert_entry(
    entry: &Entry,
    expected_key: &str,
    expected_value: &[u8],
    expected_version: u64,
    expected_expires_at_ms: Option<u64>,
) {
    assert_eq!(entry.key, expected_key);
    assert_eq!(entry.value.as_slice(), expected_value);
    assert_eq!(entry.version, expected_version);
    assert_eq!(entry.expires_at_ms, expected_expires_at_ms);
}

#[test]
fn basic_put_get_overwrite_delete_and_binary_values() {
    let mut store = KvStore::with_clock(ManualClock::new(1_000));
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
    assert!(store.get("missing").unwrap().is_none());

    let binary_val = vec![0u8, 255, 1, 2, 0, 128, 42];
    let meta1 = store.put("bin", binary_val.clone()).unwrap();
    assert_eq!(meta1.version, 1);
    assert_eq!(meta1.expires_at_ms, None);
    assert_eq!(store.len(), 1);
    assert!(!store.is_empty());

    let entry = store.get("bin").unwrap().expect("expected live entry");
    assert_entry(&entry, "bin", &binary_val, 1, None);

    let meta2 = store.put("bin", b"second".to_vec()).unwrap();
    assert_eq!(meta2.version, 2);
    assert_eq!(meta2.expires_at_ms, None);
    assert_eq!(store.len(), 1);

    let meta3 = store.put("bin", b"third".to_vec()).unwrap();
    assert_eq!(meta3.version, 3);
    assert_eq!(meta3.expires_at_ms, None);

    let entry3 = store.get("bin").unwrap().expect("expected updated entry");
    assert_entry(&entry3, "bin", b"third", 3, None);

    store.put("other", b"v".to_vec()).unwrap();
    assert_eq!(store.len(), 2);

    assert!(store.delete("bin").unwrap());
    assert!(store.get("bin").unwrap().is_none());
    assert_eq!(store.len(), 1);
    assert!(!store.delete("bin").unwrap());
    assert!(!store.delete("never_existed").unwrap());

    // Recreating a deleted key resets version to 1.
    let recreated = store.put("bin", b"fresh".to_vec()).unwrap();
    assert_eq!(recreated.version, 1);
    assert_eq!(recreated.expires_at_ms, None);
    let entry_recreated = store.get("bin").unwrap().expect("expected recreated entry");
    assert_entry(&entry_recreated, "bin", b"fresh", 1, None);

    assert!(store.delete("bin").unwrap());
    assert!(store.delete("other").unwrap());
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
}

#[test]
fn immutable_queries_and_shared_clock_control() {
    let mut store = KvStore::with_clock(ManualClock::new(1_000));
    store.put("perm", b"stay".to_vec()).unwrap();
    store
        .put_with_options("temp", b"go".to_vec(), PutOptions::new().with_ttl_ms(500))
        .unwrap();

    let ro: &KvStore<ManualClock> = &store;
    assert_eq!(ro.now_ms(), 1_000);
    assert_eq!(ro.transaction_depth(), 0);
    assert_eq!(ro.len(), 2);
    assert!(!ro.is_empty());
    assert!(ro.get("temp").unwrap().is_some());
    assert_eq!(ro.scan_prefix("", None).len(), 2);

    // Advance and set clock via &KvStore without taking &mut.
    assert_eq!(ro.clock().advance(499), 1_499);
    assert_eq!(ro.now_ms(), 1_499);
    assert!(ro.get("temp").unwrap().is_some());
    assert_eq!(ro.len(), 2);

    assert_eq!(ro.clock().advance(1), 1_500);
    assert_eq!(ro.now_ms(), 1_500);
    assert!(ro.get("temp").unwrap().is_none());
    assert_eq!(ro.len(), 1);
    assert!(!ro.is_empty());

    let entries = ro.scan_prefix("", None);
    assert_eq!(entries.len(), 1);
    assert_entry(&entries[0], "perm", b"stay", 1, None);

    ro.clock().set(5_000);
    assert_eq!(ro.now_ms(), 5_000);
    assert!(ro.get("perm").unwrap().is_some());
}

#[test]
fn empty_key_rejected_across_all_point_operations() {
    let mut store = KvStore::with_clock(ManualClock::new(100));

    assert_eq!(store.get("").err(), Some(KvError::EmptyKey));
    assert_eq!(store.put("", b"val".to_vec()).err(), Some(KvError::EmptyKey));
    assert_eq!(
        store
            .put_with_options("", b"val".to_vec(), PutOptions::new())
            .err(),
        Some(KvError::EmptyKey)
    );
    assert_eq!(
        store
            .put_with_options(
                "",
                b"val".to_vec(),
                PutOptions::new()
                    .only_if_absent()
                    .only_if_present()
                    .with_expected_version(1)
                    .with_ttl_ms(100)
            )
            .err(),
        Some(KvError::EmptyKey)
    );
    assert_eq!(store.delete(""), Err(KvError::EmptyKey));
    assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));

    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
}

#[test]
fn ttl_before_exact_and_after_expiry_and_version_reset() {
    let mut store = KvStore::with_clock(ManualClock::new(1_000));

    let meta = store
        .put_with_options("session", b"abc".to_vec(), PutOptions::new().with_ttl_ms(500))
        .unwrap();
    assert_eq!(meta.version, 1);
    assert_eq!(meta.expires_at_ms, Some(1_500));

    // Overwrite live key before expiry increments version.
    let meta2 = store
        .put_with_options("session", b"def".to_vec(), PutOptions::new().with_ttl_ms(500))
        .unwrap();
    assert_eq!(meta2.version, 2);
    assert_eq!(meta2.expires_at_ms, Some(1_500));

    // Just before expiry boundary: still live.
    store.clock().set(1_499);
    let entry = store.get("session").unwrap().expect("should be live at 1499");
    assert_entry(&entry, "session", b"def", 2, Some(1_500));
    assert_eq!(store.len(), 1);
    assert!(!store.is_empty());
    assert_eq!(store.scan_prefix("", None).len(), 1);

    // Exact expiry boundary (now == expires_at_ms): expired.
    store.clock().set(1_500);
    assert!(store.get("session").unwrap().is_none());
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
    assert!(store.scan_prefix("", None).is_empty());
    assert!(!store.delete("session").unwrap());

    // After expiry: still expired.
    store.clock().set(2_000);
    assert!(store.get("session").unwrap().is_none());
    assert_eq!(store.len(), 0);

    // Recreating an expired key resets version to 1.
    let recreated = store.put("session", b"new".to_vec()).unwrap();
    assert_eq!(recreated.version, 1);
    assert_eq!(recreated.expires_at_ms, None);
    let entry = store.get("session").unwrap().expect("recreated key must be live");
    assert_entry(&entry, "session", b"new", 1, None);
}

#[test]
fn ttl_zero_expires_immediately() {
    let mut store = KvStore::with_clock(ManualClock::new(500));

    let meta = store
        .put_with_options("instant", b"gone".to_vec(), PutOptions::new().with_ttl_ms(0))
        .unwrap();
    assert_eq!(meta.version, 1);
    assert_eq!(meta.expires_at_ms, Some(500));

    assert!(store.get("instant").unwrap().is_none());
    assert!(store.scan_prefix("", None).is_empty());
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
    assert!(!store.delete("instant").unwrap());

    // Recreating immediately assigns version 1.
    let meta2 = store.put("instant", b"alive".to_vec()).unwrap();
    assert_eq!(meta2.version, 1);
    assert_eq!(meta2.expires_at_ms, None);
}

#[test]
fn ttl_and_clock_saturating_addition() {
    let clock = ManualClock::new(u64::MAX - 10);
    let cloned = clock.clone();
    let mut store = KvStore::with_clock(clock);

    let meta = store
        .put_with_options("max", b"v".to_vec(), PutOptions::new().with_ttl_ms(100))
        .unwrap();
    assert_eq!(meta.version, 1);
    assert_eq!(meta.expires_at_ms, Some(u64::MAX));
    assert!(store.get("max").unwrap().is_some());

    // Cloned clock shares state and saturates on advance.
    assert_eq!(cloned.advance(9), u64::MAX - 1);
    assert_eq!(store.now_ms(), u64::MAX - 1);
    assert!(store.get("max").unwrap().is_some());

    assert_eq!(cloned.advance(100), u64::MAX);
    assert_eq!(store.now_ms(), u64::MAX);
    assert!(store.get("max").unwrap().is_none());

    // ManualClock::default() starts at 0.
    let default_clock = ManualClock::default();
    assert_eq!(default_clock.now_ms(), 0);
}

#[test]
fn purge_expired_outside_transaction() {
    let mut store = KvStore::with_clock(ManualClock::new(1_000));
    store.put("keep", b"forever".to_vec()).unwrap();
    store
        .put_with_options("short", b"1".to_vec(), PutOptions::new().with_ttl_ms(100))
        .unwrap();
    store
        .put_with_options("medium", b"2".to_vec(), PutOptions::new().with_ttl_ms(200))
        .unwrap();

    assert_eq!(store.purge_expired(), 0);

    store.clock().advance(100);
    assert_eq!(store.purge_expired(), 1);
    assert_eq!(store.purge_expired(), 0);
    assert_eq!(store.len(), 2);

    store.clock().advance(100);
    assert_eq!(store.purge_expired(), 1);
    assert_eq!(store.purge_expired(), 0);
    assert_eq!(store.len(), 1);
    assert!(store.get("keep").unwrap().is_some());
}

#[test]
fn purge_expired_inside_transaction_does_not_expose_shadowed_outer_entries() {
    let mut store = KvStore::with_clock(ManualClock::new(1_000));
    store.put("shadowed", b"outer".to_vec()).unwrap();
    store.put("untouched", b"base".to_vec()).unwrap();

    // Case 1: purge inside tx, then rollback restores outer key.
    store.begin();
    store
        .put_with_options("shadowed", b"inner".to_vec(), PutOptions::new().with_ttl_ms(100))
        .unwrap();
    store
        .put_with_options("inner_only", b"tmp".to_vec(), PutOptions::new().with_ttl_ms(100))
        .unwrap();

    store.clock().advance(100);
    assert!(store.get("shadowed").unwrap().is_none());
    assert!(store.get("inner_only").unwrap().is_none());
    assert_eq!(store.len(), 1);

    let removed = store.purge_expired();
    assert_eq!(removed, 2);
    assert_eq!(store.purge_expired(), 0);

    // Outer "shadowed" must remain hidden after inner purge.
    assert!(store.get("shadowed").unwrap().is_none());
    assert!(store.get("inner_only").unwrap().is_none());
    assert_eq!(store.len(), 1);
    let scanned = store.scan_prefix("", None);
    assert_eq!(scanned.len(), 1);
    assert_entry(&scanned[0], "untouched", b"base", 1, None);

    // Rollback restores the outer entry.
    store.rollback().unwrap();
    let outer = store.get("shadowed").unwrap().expect("outer entry restored on rollback");
    assert_entry(&outer, "shadowed", b"outer", 1, None);
    assert_eq!(store.len(), 2);

    // Case 2: purge inside tx, then commit keeps outer key deleted/shadowed.
    store.begin();
    store
        .put_with_options("shadowed", b"inner2".to_vec(), PutOptions::new().with_ttl_ms(50))
        .unwrap();
    store.clock().advance(50);

    assert_eq!(store.purge_expired(), 1);
    assert!(store.get("shadowed").unwrap().is_none());

    store.commit().unwrap();
    assert!(store.get("shadowed").unwrap().is_none());
    assert_eq!(store.len(), 1);
}

#[test]
fn conditional_writes_on_absent_live_and_expired_keys() {
    let mut store = KvStore::with_clock(ManualClock::new(1_000));

    // Absent key checks.
    assert_eq!(
        store
            .put_with_options("k", b"v".to_vec(), PutOptions::new().only_if_present())
            .err(),
        Some(KvError::KeyNotFound {
            key: "k".to_string()
        })
    );
    assert_eq!(
        store
            .put_with_options("k", b"v".to_vec(), PutOptions::new().with_expected_version(1))
            .err(),
        Some(KvError::VersionMismatch {
            key: "k".to_string(),
            expected: 1,
            actual: None,
        })
    );
    assert!(store.is_empty());

    // Create with only_if_absent succeeds.
    let meta1 = store
        .put_with_options("k", b"v1".to_vec(), PutOptions::new().only_if_absent())
        .unwrap();
    assert_eq!(meta1.version, 1);

    // Live key checks.
    assert_eq!(
        store
            .put_with_options("k", b"v_fail".to_vec(), PutOptions::new().only_if_absent())
            .err(),
        Some(KvError::KeyAlreadyExists {
            key: "k".to_string()
        })
    );
    assert_eq!(
        store
            .put_with_options("k", b"v_fail".to_vec(), PutOptions::new().with_expected_version(2))
            .err(),
        Some(KvError::VersionMismatch {
            key: "k".to_string(),
            expected: 2,
            actual: Some(1),
        })
    );
    // Failed writes leave state and version untouched.
    let unchanged = store.get("k").unwrap().unwrap();
    assert_entry(&unchanged, "k", b"v1", 1, None);

    // only_if_present succeeds on live key.
    let meta2 = store
        .put_with_options("k", b"v2".to_vec(), PutOptions::new().only_if_present())
        .unwrap();
    assert_eq!(meta2.version, 2);

    // Combined only_if_present + expected_version + ttl succeeds on matching version.
    let meta3 = store
        .put_with_options(
            "k",
            b"v3".to_vec(),
            PutOptions::new()
                .only_if_present()
                .with_expected_version(2)
                .with_ttl_ms(100),
        )
        .unwrap();
    assert_eq!(meta3.version, 3);
    assert_eq!(meta3.expires_at_ms, Some(1_100));

    // Expire key, then test conditional writes on expired key.
    store.clock().advance(100);
    assert_eq!(
        store
            .put_with_options("k", b"fail".to_vec(), PutOptions::new().only_if_present())
            .err(),
        Some(KvError::KeyNotFound {
            key: "k".to_string()
        })
    );
    assert_eq!(
        store
            .put_with_options("k", b"fail".to_vec(), PutOptions::new().with_expected_version(3))
            .err(),
        Some(KvError::VersionMismatch {
            key: "k".to_string(),
            expected: 3,
            actual: None,
        })
    );
    assert!(store.get("k").unwrap().is_none());

    // only_if_absent succeeds on expired key and resets version to 1.
    let meta_reborn = store
        .put_with_options("k", b"reborn".to_vec(), PutOptions::new().only_if_absent())
        .unwrap();
    assert_eq!(meta_reborn.version, 1);
    assert_eq!(meta_reborn.expires_at_ms, None);
    let reborn = store.get("k").unwrap().unwrap();
    assert_entry(&reborn, "k", b"reborn", 1, None);
}

#[test]
fn conditional_write_precondition_precedence() {
    let mut store = KvStore::with_clock(ManualClock::new(1_000));
    store.put("live", b"v1".to_vec()).unwrap();
    store
        .put_with_options("exp", b"v1".to_vec(), PutOptions::new().with_ttl_ms(50))
        .unwrap();
    store.clock().advance(50);

    let make_all_opts = || {
        PutOptions::new()
            .only_if_absent()
            .only_if_present()
            .with_expected_version(99)
    };

    // 1. Empty key takes precedence over everything.
    assert_eq!(
        store.put_with_options("", b"x".to_vec(), make_all_opts()).err(),
        Some(KvError::EmptyKey)
    );

    // 2. only_if_absent takes precedence over only_if_present and expected_version on live key.
    assert_eq!(
        store
            .put_with_options("live", b"x".to_vec(), make_all_opts())
            .err(),
        Some(KvError::KeyAlreadyExists {
            key: "live".to_string()
        })
    );

    // 3. only_if_present takes precedence over expected_version on absent and expired keys.
    assert_eq!(
        store
            .put_with_options("absent", b"x".to_vec(), make_all_opts())
            .err(),
        Some(KvError::KeyNotFound {
            key: "absent".to_string()
        })
    );
    assert_eq!(
        store
            .put_with_options("exp", b"x".to_vec(), make_all_opts())
            .err(),
        Some(KvError::KeyNotFound {
            key: "exp".to_string()
        })
    );

    // 4. expected_version checked when only_if_present passes on live key.
    assert_eq!(
        store
            .put_with_options(
                "live",
                b"x".to_vec(),
                PutOptions::new().only_if_present().with_expected_version(99)
            )
            .err(),
        Some(KvError::VersionMismatch {
            key: "live".to_string(),
            expected: 99,
            actual: Some(1),
        })
    );

    // Confirm live key was never mutated by any failed write.
    let live = store.get("live").unwrap().unwrap();
    assert_entry(&live, "live", b"v1", 1, None);
}

#[test]
fn conditional_delete_by_version() {
    let mut store = KvStore::with_clock(ManualClock::new(1_000));

    // Absent key -> VersionMismatch with actual: None.
    assert_eq!(
        store.delete_if_version("missing", 1),
        Err(KvError::VersionMismatch {
            key: "missing".to_string(),
            expected: 1,
            actual: None,
        })
    );

    // Live key at version 2.
    store.put("k", b"v1".to_vec()).unwrap();
    store.put("k", b"v2".to_vec()).unwrap();

    // Mismatched version leaves key intact.
    assert_eq!(
        store.delete_if_version("k", 1),
        Err(KvError::VersionMismatch {
            key: "k".to_string(),
            expected: 1,
            actual: Some(2),
        })
    );
    let still_live = store.get("k").unwrap().unwrap();
    assert_entry(&still_live, "k", b"v2", 2, None);

    // Matching version removes key and returns true.
    assert_eq!(store.delete_if_version("k", 2), Ok(true));
    assert!(store.get("k").unwrap().is_none());

    // Expired key -> VersionMismatch with actual: None.
    store
        .put_with_options("exp", b"v".to_vec(), PutOptions::new().with_ttl_ms(100))
        .unwrap();
    store.clock().advance(100);
    assert_eq!(
        store.delete_if_version("exp", 1),
        Err(KvError::VersionMismatch {
            key: "exp".to_string(),
            expected: 1,
            actual: None,
        })
    );
}

#[test]
fn ordered_prefix_scans_with_limits_ttl_and_transactions() {
    let mut store = KvStore::with_clock(ManualClock::new(1_000));

    store.put("user:3", b"u3".to_vec()).unwrap();
    store.put("item:1", b"i1".to_vec()).unwrap();
    store.put("user:1", b"u1".to_vec()).unwrap();
    store.put("user:2", b"u2".to_vec()).unwrap();
    store.put("alpha", b"a".to_vec()).unwrap();
    store.put("user:10", b"u10".to_vec()).unwrap();
    store
        .put_with_options("user:0", b"exp".to_vec(), PutOptions::new().with_ttl_ms(50))
        .unwrap();

    // Empty prefix scans all live keys in lexicographical order.
    let all_keys: Vec<String> = store
        .scan_prefix("", None)
        .into_iter()
        .map(|e| e.key)
        .collect();
    assert_eq!(
        all_keys,
        vec![
            "alpha", "item:1", "user:0", "user:1", "user:10", "user:2", "user:3"
        ]
    );

    // Expire user:0.
    store.clock().advance(50);

    let user_keys: Vec<String> = store
        .scan_prefix("user:", None)
        .into_iter()
        .map(|e| e.key)
        .collect();
    assert_eq!(user_keys, vec!["user:1", "user:10", "user:2", "user:3"]);

    // Non-matching prefix.
    assert!(store.scan_prefix("none:", None).is_empty());

    // Zero and finite limits.
    assert!(store.scan_prefix("user:", Some(0)).is_empty());
    let limited: Vec<String> = store
        .scan_prefix("user:", Some(2))
        .into_iter()
        .map(|e| e.key)
        .collect();
    assert_eq!(limited, vec!["user:1", "user:10"]);
    assert_eq!(store.scan_prefix("user:", Some(100)).len(), 4);

    // Transactional mutations: delete, overwrite, insert, and expired inner shadowing.
    store.begin();
    assert!(store.delete("user:2").unwrap());
    store.put("user:1", b"u1_tx".to_vec()).unwrap();
    store.put("user:15", b"u15_tx".to_vec()).unwrap();
    store
        .put_with_options("user:3", b"u3_exp".to_vec(), PutOptions::new().with_ttl_ms(10))
        .unwrap();
    store.clock().advance(10);

    // user:3 is shadowed by an expired inner write so it must not appear;
    // user:1 must appear once with updated value and version 2.
    let tx_entries = store.scan_prefix("user:", None);
    let tx_keys: Vec<&str> = tx_entries.iter().map(|e| e.key.as_str()).collect();
    assert_eq!(tx_keys, vec!["user:1", "user:10", "user:15"]);
    assert_entry(&tx_entries[0], "user:1", b"u1_tx", 2, None);
    assert_entry(&tx_entries[1], "user:10", b"u10", 1, None);
    assert_entry(&tx_entries[2], "user:15", b"u15_tx", 1, None);

    let tx_limited: Vec<String> = store
        .scan_prefix("user:", Some(2))
        .into_iter()
        .map(|e| e.key)
        .collect();
    assert_eq!(tx_limited, vec!["user:1", "user:10"]);

    // Rollback restores base scan view (including user:2 and user:3).
    store.rollback().unwrap();
    let after_rollback: Vec<String> = store
        .scan_prefix("user:", None)
        .into_iter()
        .map(|e| e.key)
        .collect();
    assert_eq!(after_rollback, vec!["user:1", "user:10", "user:2", "user:3"]);
    let u1 = store.get("user:1").unwrap().unwrap();
    assert_entry(&u1, "user:1", b"u1", 1, None);
}

#[test]
fn commit_and_rollback_without_active_transaction() {
    let mut store = KvStore::with_clock(ManualClock::new(0));
    assert_eq!(store.transaction_depth(), 0);
    assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
    assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));

    store.begin();
    assert_eq!(store.transaction_depth(), 1);
    store.commit().unwrap();
    assert_eq!(store.transaction_depth(), 0);
    assert_eq!(store.commit(), Err(KvError::NoActiveTransaction));
    assert_eq!(store.rollback(), Err(KvError::NoActiveTransaction));
}

#[test]
fn single_transaction_read_your_writes_delete_shadowing_and_recreate() {
    let mut store = KvStore::with_clock(ManualClock::new(100));
    store.put("a", b"a1".to_vec()).unwrap();
    store.put("b", b"b1".to_vec()).unwrap();

    store.begin();
    assert_eq!(store.transaction_depth(), 1);

    let meta_a = store.put("a", b"a2".to_vec()).unwrap();
    assert_eq!(meta_a.version, 2);
    assert!(store.delete("b").unwrap());
    assert!(!store.delete("b").unwrap());
    store.put("c", b"c1".to_vec()).unwrap();

    assert_eq!(store.len(), 2);
    assert!(!store.is_empty());
    assert_entry(&store.get("a").unwrap().unwrap(), "a", b"a2", 2, None);
    assert!(store.get("b").unwrap().is_none());
    assert_entry(&store.get("c").unwrap().unwrap(), "c", b"c1", 1, None);

    // Recreating a transactionally deleted key starts at version 1.
    let meta_b = store.put("b", b"b_recreated".to_vec()).unwrap();
    assert_eq!(meta_b.version, 1);
    assert_entry(
        &store.get("b").unwrap().unwrap(),
        "b",
        b"b_recreated",
        1,
        None,
    );
    assert_eq!(store.len(), 3);

    // Deleting everything inside the transaction yields empty view.
    assert!(store.delete("a").unwrap());
    assert!(store.delete("b").unwrap());
    assert!(store.delete("c").unwrap());
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());

    // Rollback restores original base state.
    store.rollback().unwrap();
    assert_eq!(store.transaction_depth(), 0);
    assert_eq!(store.len(), 2);
    assert_entry(&store.get("a").unwrap().unwrap(), "a", b"a1", 1, None);
    assert_entry(&store.get("b").unwrap().unwrap(), "b", b"b1", 1, None);
    assert!(store.get("c").unwrap().is_none());
}

#[test]
fn nested_transactions_inner_commit_outer_rollback() {
    let mut store = KvStore::with_clock(ManualClock::new(100));
    store.put("k", b"base".to_vec()).unwrap();

    store.begin();
    assert_eq!(store.transaction_depth(), 1);
    assert_eq!(store.put("k", b"d1".to_vec()).unwrap().version, 2);
    store.put("d1_only", b"1".to_vec()).unwrap();

    store.begin();
    assert_eq!(store.transaction_depth(), 2);
    assert_eq!(store.put("k", b"d2".to_vec()).unwrap().version, 3);
    store.put("d2_only", b"2".to_vec()).unwrap();

    store.begin();
    assert_eq!(store.transaction_depth(), 3);
    assert!(store.delete("d1_only").unwrap());
    store.put("d3_only", b"3".to_vec()).unwrap();

    assert_eq!(store.len(), 3);
    assert_entry(&store.get("k").unwrap().unwrap(), "k", b"d2", 3, None);
    assert!(store.get("d1_only").unwrap().is_none());
    assert_entry(&store.get("d2_only").unwrap().unwrap(), "d2_only", b"2", 1, None);
    assert_entry(&store.get("d3_only").unwrap().unwrap(), "d3_only", b"3", 1, None);

    // Commit depth 3 -> depth 2.
    store.commit().unwrap();
    assert_eq!(store.transaction_depth(), 2);
    assert!(store.get("d1_only").unwrap().is_none());
    assert_entry(&store.get("d3_only").unwrap().unwrap(), "d3_only", b"3", 1, None);

    // Commit depth 2 -> depth 1.
    store.commit().unwrap();
    assert_eq!(store.transaction_depth(), 1);
    assert_entry(&store.get("k").unwrap().unwrap(), "k", b"d2", 3, None);
    assert!(store.get("d1_only").unwrap().is_none());
    assert_entry(&store.get("d2_only").unwrap().unwrap(), "d2_only", b"2", 1, None);
    assert_entry(&store.get("d3_only").unwrap().unwrap(), "d3_only", b"3", 1, None);

    // Rollback outermost transaction discards all nested commits.
    store.rollback().unwrap();
    assert_eq!(store.transaction_depth(), 0);
    assert_eq!(store.len(), 1);
    assert_entry(&store.get("k").unwrap().unwrap(), "k", b"base", 1, None);
    assert!(store.get("d1_only").unwrap().is_none());
    assert!(store.get("d2_only").unwrap().is_none());
    assert!(store.get("d3_only").unwrap().is_none());
}

#[test]
fn nested_transactions_inner_rollback_outer_commit() {
    let mut store = KvStore::with_clock(ManualClock::new(100));
    store.put("base", b"0".to_vec()).unwrap();

    store.begin();
    assert_eq!(store.transaction_depth(), 1);
    store.put("outer", b"1".to_vec()).unwrap();
    assert_eq!(store.put("base", b"1".to_vec()).unwrap().version, 2);

    store.begin();
    assert_eq!(store.transaction_depth(), 2);
    assert!(store.delete("base").unwrap());
    store.put("inner2", b"2".to_vec()).unwrap();

    store.begin();
    assert_eq!(store.transaction_depth(), 3);
    store.put("inner3", b"3".to_vec()).unwrap();
    assert_eq!(store.put("outer", b"3".to_vec()).unwrap().version, 2);

    // Rollback depth 3 -> depth 2.
    store.rollback().unwrap();
    assert_eq!(store.transaction_depth(), 2);
    assert!(store.get("inner3").unwrap().is_none());
    assert_entry(&store.get("outer").unwrap().unwrap(), "outer", b"1", 1, None);
    assert!(store.get("base").unwrap().is_none());
    assert_entry(&store.get("inner2").unwrap().unwrap(), "inner2", b"2", 1, None);

    // Rollback depth 2 -> depth 1.
    store.rollback().unwrap();
    assert_eq!(store.transaction_depth(), 1);
    assert!(store.get("inner2").unwrap().is_none());
    assert_entry(&store.get("base").unwrap().unwrap(), "base", b"1", 2, None);
    assert_entry(&store.get("outer").unwrap().unwrap(), "outer", b"1", 1, None);

    // Commit depth 1 -> base store.
    store.commit().unwrap();
    assert_eq!(store.transaction_depth(), 0);
    assert_eq!(store.len(), 2);
    assert_entry(&store.get("base").unwrap().unwrap(), "base", b"1", 2, None);
    assert_entry(&store.get("outer").unwrap().unwrap(), "outer", b"1", 1, None);
    assert!(store.get("inner2").unwrap().is_none());
    assert!(store.get("inner3").unwrap().is_none());
}

#[test]
fn nested_transactions_full_three_level_commit() {
    let mut store = KvStore::with_clock(ManualClock::new(100));
    store.put("x", b"x1".to_vec()).unwrap();
    store.put("y", b"y1".to_vec()).unwrap();

    store.begin(); // depth 1
    assert_eq!(store.put("x", b"x2".to_vec()).unwrap().version, 2);
    store.put("d1", b"1".to_vec()).unwrap();

    store.begin(); // depth 2
    assert!(store.delete("y").unwrap());
    store.put("d2", b"2".to_vec()).unwrap();

    store.begin(); // depth 3
    assert_eq!(store.transaction_depth(), 3);
    // Recreating y deleted at depth 2 assigns version 1.
    assert_eq!(store.put("y", b"y_new".to_vec()).unwrap().version, 1);
    assert_eq!(store.put("x", b"x3".to_vec()).unwrap().version, 3);
    store.put("d3", b"3".to_vec()).unwrap();

    store.commit().unwrap(); // 3 -> 2
    store.commit().unwrap(); // 2 -> 1
    store.commit().unwrap(); // 1 -> 0
    assert_eq!(store.transaction_depth(), 0);

    assert_eq!(store.len(), 5);
    assert_entry(&store.get("x").unwrap().unwrap(), "x", b"x3", 3, None);
    assert_entry(&store.get("y").unwrap().unwrap(), "y", b"y_new", 1, None);
    assert_entry(&store.get("d1").unwrap().unwrap(), "d1", b"1", 1, None);
    assert_entry(&store.get("d2").unwrap().unwrap(), "d2", b"2", 1, None);
    assert_entry(&store.get("d3").unwrap().unwrap(), "d3", b"3", 1, None);
}

#[test]
fn nested_transaction_conditional_ops_respect_visible_state() {
    let mut store = KvStore::with_clock(ManualClock::new(100));
    store.put("k", b"base".to_vec()).unwrap();

    store.begin(); // depth 1
    assert!(store.delete("k").unwrap());

    store.begin(); // depth 2
    // Deleted in depth 1 -> only_if_absent succeeds with version 1.
    let meta = store
        .put_with_options("k", b"d2".to_vec(), PutOptions::new().only_if_absent())
        .unwrap();
    assert_eq!(meta.version, 1);

    // Conditional delete matches uncommitted version 1.
    assert_eq!(store.delete_if_version("k", 1), Ok(true));
    assert!(store.get("k").unwrap().is_none());

    store.commit().unwrap(); // 2 -> 1
    store.commit().unwrap(); // 1 -> 0
    assert!(store.get("k").unwrap().is_none());
}

#[test]
fn system_clock_sanity_check() {
    let mut store = KvStore::new();
    let now = store.now_ms();
    assert!(now > 0);
    assert!(SystemClock::default().now_ms() > 0);

    let default_store = KvStore::<SystemClock>::default();
    assert!(default_store.now_ms() > 0);
    assert!(default_store.is_empty());

    store.put("hello", b"world".to_vec()).unwrap();
    let entry = store.get("hello").unwrap().expect("expected entry");
    assert_entry(&entry, "hello", b"world", 1, None);

    let meta = store
        .put_with_options(
            "with_ttl",
            b"val".to_vec(),
            PutOptions::new().with_ttl_ms(60_000),
        )
        .unwrap();
    assert_eq!(meta.version, 1);
    let expires_at = meta.expires_at_ms.expect("expected expiration timestamp");
    assert!(expires_at >= now);
    assert!(store.get("with_ttl").unwrap().is_some());
}

#[test]
fn error_display_and_std_error_trait() {
    fn format_as_std_error(err: &dyn Error) -> String {
        err.to_string()
    }

    let empty_msg = format_as_std_error(&KvError::EmptyKey);
    assert!(!empty_msg.trim().is_empty());

    let no_tx_msg = format_as_std_error(&KvError::NoActiveTransaction);
    assert!(!no_tx_msg.trim().is_empty());

    let exists_msg = format_as_std_error(&KvError::KeyAlreadyExists {
        key: "alpha_key".to_string(),
    });
    assert!(exists_msg.contains("alpha_key"), "got: {exists_msg}");

    let not_found_msg = format_as_std_error(&KvError::KeyNotFound {
        key: "beta_key".to_string(),
    });
    assert!(not_found_msg.contains("beta_key"), "got: {not_found_msg}");

    let mismatch_some = format_as_std_error(&KvError::VersionMismatch {
        key: "gamma_key".to_string(),
        expected: 7,
        actual: Some(3),
    });
    assert!(mismatch_some.contains("gamma_key"), "got: {mismatch_some}");
    assert!(mismatch_some.contains('7'), "got: {mismatch_some}");
    assert!(mismatch_some.contains('3'), "got: {mismatch_some}");

    let mismatch_none = format_as_std_error(&KvError::VersionMismatch {
        key: "delta_key".to_string(),
        expected: 4,
        actual: None,
    });
    assert!(mismatch_none.contains("delta_key"), "got: {mismatch_none}");
    assert!(mismatch_none.contains('4'), "got: {mismatch_none}");
}
