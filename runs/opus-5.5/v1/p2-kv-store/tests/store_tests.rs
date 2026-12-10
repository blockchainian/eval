use p2_kv_store::{Clock, Entry, EntryMeta, KvStore, ManualClock, SetOptions, StoreError, SystemClock};

// ---------- helpers ----------

fn store_at(now: u64) -> KvStore<ManualClock> {
    KvStore::new(ManualClock::new(now))
}

fn plain() -> SetOptions {
    SetOptions::default()
}

fn ttl(ms: u64) -> SetOptions {
    SetOptions {
        ttl_ms: Some(ms),
        ..SetOptions::default()
    }
}

fn if_absent() -> SetOptions {
    SetOptions {
        only_if_absent: true,
        ..SetOptions::default()
    }
}

fn if_present() -> SetOptions {
    SetOptions {
        only_if_present: true,
        ..SetOptions::default()
    }
}

fn if_version(v: u64) -> SetOptions {
    SetOptions {
        expected_version: Some(v),
        ..SetOptions::default()
    }
}

fn value_of(store: &KvStore<ManualClock>, key: &str) -> Option<Vec<u8>> {
    store.get(key).unwrap().map(|e| e.value)
}

fn version_of(store: &KvStore<ManualClock>, key: &str) -> Option<u64> {
    store.get(key).unwrap().map(|e| e.meta.version)
}

fn keys(entries: &[Entry]) -> Vec<String> {
    entries.iter().map(|e| e.key.clone()).collect()
}

fn mismatch(key: &str, expected: u64, actual: Option<u64>) -> StoreError {
    StoreError::VersionMismatch {
        key: key.to_string(),
        expected,
        actual,
    }
}

// ---------- clocks ----------

#[test]
fn manual_clock_new_advance_set() {
    let clock = ManualClock::new(100);
    assert_eq!(clock.now_ms(), 100);
    clock.advance(50);
    assert_eq!(clock.now_ms(), 150);
    clock.set(10);
    assert_eq!(clock.now_ms(), 10);
}

#[test]
fn manual_clock_advance_saturates() {
    let clock = ManualClock::new(u64::MAX - 1);
    clock.advance(10);
    assert_eq!(clock.now_ms(), u64::MAX);
}

#[test]
fn store_exposes_clock() {
    let store = store_at(42);
    assert_eq!(store.clock().now_ms(), 42);
    store.clock().advance(8);
    assert_eq!(store.clock().now_ms(), 50);
}

#[test]
fn system_clock_sanity() {
    let clock = SystemClock;
    let a = clock.now_ms();
    let b = clock.now_ms();
    // 2020-09-13T12:26:40Z in ms; any current epoch time is above this.
    assert!(a > 1_600_000_000_000, "SystemClock returned {a}");
    assert!(b >= a);

    let store = KvStore::new(SystemClock);
    assert!(store.clock().now_ms() >= a);
}

// ---------- basic operations ----------

#[test]
fn new_store_is_empty() {
    let store = store_at(0);
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(store.get("missing").unwrap(), None);
}

#[test]
fn set_then_get_returns_full_entry() {
    let mut store = store_at(1_000);
    let meta = store.set("a", b"one".to_vec(), plain()).unwrap();
    assert_eq!(
        meta,
        EntryMeta {
            version: 1,
            expires_at_ms: None
        }
    );
    assert_eq!(
        store.get("a").unwrap(),
        Some(Entry {
            key: "a".to_string(),
            value: b"one".to_vec(),
            meta: EntryMeta {
                version: 1,
                expires_at_ms: None
            },
        })
    );
    assert_eq!(store.len(), 1);
    assert!(!store.is_empty());
}

#[test]
fn set_accepts_owned_string_key() {
    let mut store = store_at(0);
    store.set(String::from("owned"), vec![1, 2, 3], plain()).unwrap();
    assert_eq!(value_of(&store, "owned"), Some(vec![1, 2, 3]));
}

#[test]
fn overwrite_increments_version() {
    let mut store = store_at(0);
    assert_eq!(store.set("k", b"v1".to_vec(), plain()).unwrap().version, 1);
    assert_eq!(store.set("k", b"v2".to_vec(), plain()).unwrap().version, 2);
    assert_eq!(store.set("k", b"v3".to_vec(), plain()).unwrap().version, 3);
    let e = store.get("k").unwrap().unwrap();
    assert_eq!(e.value, b"v3".to_vec());
    assert_eq!(e.meta.version, 3);
    assert_eq!(store.len(), 1);
}

#[test]
fn versions_are_per_key() {
    let mut store = store_at(0);
    store.set("a", vec![], plain()).unwrap();
    store.set("a", vec![], plain()).unwrap();
    store.set("b", vec![], plain()).unwrap();
    assert_eq!(version_of(&store, "a"), Some(2));
    assert_eq!(version_of(&store, "b"), Some(1));
}

#[test]
fn empty_value_is_stored() {
    let mut store = store_at(0);
    store.set("k", Vec::new(), plain()).unwrap();
    assert_eq!(value_of(&store, "k"), Some(Vec::new()));
    assert_eq!(store.len(), 1);
}

#[test]
fn delete_existing_and_absent() {
    let mut store = store_at(0);
    store.set("a", b"x".to_vec(), plain()).unwrap();
    store.set("b", b"y".to_vec(), plain()).unwrap();
    assert_eq!(store.len(), 2);

    assert_eq!(store.delete("a"), Ok(true));
    assert_eq!(store.get("a").unwrap(), None);
    assert_eq!(store.len(), 1);

    assert_eq!(store.delete("a"), Ok(false));
    assert_eq!(store.delete("never"), Ok(false));

    assert_eq!(store.delete("b"), Ok(true));
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
}

#[test]
fn recreate_after_delete_resets_version() {
    let mut store = store_at(0);
    store.set("k", b"1".to_vec(), plain()).unwrap();
    store.set("k", b"2".to_vec(), plain()).unwrap();
    assert_eq!(store.delete("k"), Ok(true));
    let meta = store.set("k", b"3".to_vec(), plain()).unwrap();
    assert_eq!(meta.version, 1);
    assert_eq!(version_of(&store, "k"), Some(1));
}

// ---------- empty key ----------

#[test]
fn empty_key_rejected_everywhere() {
    let mut store = store_at(0);
    assert_eq!(store.get(""), Err(StoreError::EmptyKey));
    assert_eq!(store.set("", b"v".to_vec(), plain()), Err(StoreError::EmptyKey));
    assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
    assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    assert!(store.is_empty());
}

#[test]
fn empty_key_checked_before_conditions() {
    let mut store = store_at(0);
    let all = SetOptions {
        ttl_ms: Some(10),
        expected_version: Some(7),
        only_if_absent: true,
        only_if_present: true,
    };
    assert_eq!(store.set("", vec![], all), Err(StoreError::EmptyKey));
    assert_eq!(store.set("", vec![], if_present()), Err(StoreError::EmptyKey));
    assert_eq!(store.set("", vec![], if_version(1)), Err(StoreError::EmptyKey));
}

#[test]
fn empty_key_rejected_inside_transaction() {
    let mut store = store_at(0);
    store.begin();
    assert_eq!(store.get(""), Err(StoreError::EmptyKey));
    assert_eq!(store.set("", vec![], plain()), Err(StoreError::EmptyKey));
    assert_eq!(store.delete(""), Err(StoreError::EmptyKey));
    assert_eq!(store.delete_if_version("", 1), Err(StoreError::EmptyKey));
    assert_eq!(store.len(), 0);
}

// ---------- TTL ----------

#[test]
fn ttl_sets_expiry_from_clock() {
    let mut store = store_at(1_000);
    let meta = store.set("k", b"v".to_vec(), ttl(500)).unwrap();
    assert_eq!(meta.expires_at_ms, Some(1_500));
    assert_eq!(meta.version, 1);
    assert_eq!(store.get("k").unwrap().unwrap().meta.expires_at_ms, Some(1_500));
}

#[test]
fn ttl_visible_before_expiry() {
    let mut store = store_at(1_000);
    store.set("k", b"v".to_vec(), ttl(100)).unwrap();
    store.clock().advance(99);
    assert_eq!(store.clock().now_ms(), 1_099);
    assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
    assert_eq!(store.len(), 1);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["k"]);
}

#[test]
fn ttl_expires_at_exact_boundary() {
    let mut store = store_at(1_000);
    store.set("k", b"v".to_vec(), ttl(100)).unwrap();
    store.clock().set(1_100);
    assert_eq!(store.get("k").unwrap(), None);
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
    assert!(store.scan_prefix("", None).is_empty());
}

#[test]
fn ttl_invisible_after_expiry() {
    let mut store = store_at(1_000);
    store.set("k", b"v".to_vec(), ttl(100)).unwrap();
    store.clock().advance(5_000);
    assert_eq!(store.get("k").unwrap(), None);
    assert_eq!(store.len(), 0);
}

#[test]
fn ttl_zero_expires_immediately() {
    let mut store = store_at(1_000);
    let meta = store.set("k", b"v".to_vec(), ttl(0)).unwrap();
    assert_eq!(meta.expires_at_ms, Some(1_000));
    assert_eq!(store.get("k").unwrap(), None);
    assert_eq!(store.len(), 0);
    assert!(store.is_empty());
    assert!(store.scan_prefix("k", None).is_empty());
}

#[test]
fn ttl_saturates_at_u64_max() {
    let mut store = store_at(u64::MAX - 5);
    let meta = store.set("k", b"v".to_vec(), ttl(100)).unwrap();
    assert_eq!(meta.expires_at_ms, Some(u64::MAX));
    assert!(store.get("k").unwrap().is_some());
}

#[test]
fn no_ttl_never_expires() {
    let mut store = store_at(0);
    store.set("k", b"v".to_vec(), plain()).unwrap();
    store.clock().set(u64::MAX);
    assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
}

#[test]
fn overwrite_without_ttl_clears_expiry() {
    let mut store = store_at(1_000);
    store.set("k", b"v1".to_vec(), ttl(100)).unwrap();
    let meta = store.set("k", b"v2".to_vec(), plain()).unwrap();
    assert_eq!(meta.version, 2);
    assert_eq!(meta.expires_at_ms, None);
    store.clock().advance(10_000);
    assert_eq!(value_of(&store, "k"), Some(b"v2".to_vec()));
}

#[test]
fn overwrite_with_new_ttl_uses_current_time() {
    let mut store = store_at(1_000);
    store.set("k", b"v1".to_vec(), ttl(100)).unwrap();
    store.clock().advance(50);
    let meta = store.set("k", b"v2".to_vec(), ttl(100)).unwrap();
    assert_eq!(meta.version, 2);
    assert_eq!(meta.expires_at_ms, Some(1_150));
    store.clock().set(1_120);
    assert_eq!(value_of(&store, "k"), Some(b"v2".to_vec()));
    store.clock().set(1_150);
    assert_eq!(store.get("k").unwrap(), None);
}

#[test]
fn recreate_expired_key_resets_version() {
    let mut store = store_at(0);
    store.set("k", b"1".to_vec(), plain()).unwrap();
    store.set("k", b"2".to_vec(), ttl(10)).unwrap();
    assert_eq!(version_of(&store, "k"), Some(2));
    store.clock().advance(10);
    assert_eq!(store.get("k").unwrap(), None);
    let meta = store.set("k", b"3".to_vec(), plain()).unwrap();
    assert_eq!(meta.version, 1);
    assert_eq!(meta.expires_at_ms, None);
    assert_eq!(value_of(&store, "k"), Some(b"3".to_vec()));
}

#[test]
fn delete_expired_returns_false() {
    let mut store = store_at(0);
    store.set("k", b"v".to_vec(), ttl(10)).unwrap();
    store.clock().advance(10);
    assert_eq!(store.delete("k"), Ok(false));
}

#[test]
fn len_counts_only_live_keys() {
    let mut store = store_at(0);
    store.set("a", vec![], plain()).unwrap();
    store.set("b", vec![], ttl(10)).unwrap();
    store.set("c", vec![], ttl(20)).unwrap();
    assert_eq!(store.len(), 3);
    store.clock().set(10);
    assert_eq!(store.len(), 2);
    store.clock().set(20);
    assert_eq!(store.len(), 1);
    assert!(!store.is_empty());
}

#[test]
fn purge_expired_removes_and_counts() {
    let mut store = store_at(0);
    store.set("live", vec![], plain()).unwrap();
    store.set("t10", vec![], ttl(10)).unwrap();
    store.set("t20", vec![], ttl(20)).unwrap();
    store.set("t30", vec![], ttl(30)).unwrap();

    assert_eq!(store.purge_expired(), 0);

    store.clock().set(20);
    assert_eq!(store.purge_expired(), 2);
    assert_eq!(store.purge_expired(), 0);
    assert_eq!(store.len(), 2);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["live", "t30"]);

    store.clock().set(30);
    assert_eq!(store.purge_expired(), 1);
    assert_eq!(store.len(), 1);
    assert_eq!(value_of(&store, "live"), Some(vec![]));
}

#[test]
fn purge_expired_on_empty_store() {
    let mut store = store_at(0);
    assert_eq!(store.purge_expired(), 0);
}

#[test]
fn purge_then_recreate_starts_at_version_one() {
    let mut store = store_at(0);
    store.set("k", vec![], plain()).unwrap();
    store.set("k", vec![], ttl(5)).unwrap();
    store.clock().advance(5);
    assert_eq!(store.purge_expired(), 1);
    assert_eq!(store.set("k", vec![], plain()).unwrap().version, 1);
}

// ---------- conditional set ----------

#[test]
fn only_if_absent_on_absent_live_expired() {
    let mut store = store_at(0);
    // absent
    let meta = store.set("k", b"a".to_vec(), if_absent()).unwrap();
    assert_eq!(meta.version, 1);
    // live
    assert_eq!(
        store.set("k", b"b".to_vec(), if_absent()),
        Err(StoreError::KeyAlreadyExists {
            key: "k".to_string()
        })
    );
    assert_eq!(value_of(&store, "k"), Some(b"a".to_vec()));
    // expired
    store.set("e", b"old".to_vec(), ttl(10)).unwrap();
    store.clock().advance(10);
    let meta = store.set("e", b"new".to_vec(), if_absent()).unwrap();
    assert_eq!(meta.version, 1);
    assert_eq!(value_of(&store, "e"), Some(b"new".to_vec()));
}

#[test]
fn only_if_present_on_absent_live_expired() {
    let mut store = store_at(0);
    // absent
    assert_eq!(
        store.set("k", b"a".to_vec(), if_present()),
        Err(StoreError::KeyNotFound {
            key: "k".to_string()
        })
    );
    assert_eq!(store.get("k").unwrap(), None);
    assert!(store.is_empty());
    // live
    store.set("k", b"a".to_vec(), plain()).unwrap();
    let meta = store.set("k", b"b".to_vec(), if_present()).unwrap();
    assert_eq!(meta.version, 2);
    assert_eq!(value_of(&store, "k"), Some(b"b".to_vec()));
    // expired
    store.set("e", b"old".to_vec(), ttl(10)).unwrap();
    store.clock().advance(10);
    assert_eq!(
        store.set("e", b"new".to_vec(), if_present()),
        Err(StoreError::KeyNotFound {
            key: "e".to_string()
        })
    );
    assert_eq!(store.get("e").unwrap(), None);
}

#[test]
fn expected_version_on_absent_live_expired() {
    let mut store = store_at(0);
    // absent
    assert_eq!(
        store.set("k", b"a".to_vec(), if_version(1)),
        Err(mismatch("k", 1, None))
    );
    assert!(store.is_empty());
    // live, matching
    store.set("k", b"a".to_vec(), plain()).unwrap();
    let meta = store.set("k", b"b".to_vec(), if_version(1)).unwrap();
    assert_eq!(meta.version, 2);
    // live, mismatching
    assert_eq!(
        store.set("k", b"c".to_vec(), if_version(1)),
        Err(mismatch("k", 1, Some(2)))
    );
    assert_eq!(
        store.set("k", b"c".to_vec(), if_version(5)),
        Err(mismatch("k", 5, Some(2)))
    );
    assert_eq!(value_of(&store, "k"), Some(b"b".to_vec()));
    assert_eq!(version_of(&store, "k"), Some(2));
    // expired
    store.set("e", b"old".to_vec(), ttl(10)).unwrap();
    assert_eq!(version_of(&store, "e"), Some(1));
    store.clock().advance(10);
    assert_eq!(
        store.set("e", b"new".to_vec(), if_version(1)),
        Err(mismatch("e", 1, None))
    );
    assert_eq!(store.get("e").unwrap(), None);
}

#[test]
fn both_absent_and_present_flags() {
    let mut store = store_at(0);
    let both = SetOptions {
        only_if_absent: true,
        only_if_present: true,
        ..SetOptions::default()
    };
    assert_eq!(
        store.set("k", vec![], both.clone()),
        Err(StoreError::KeyNotFound {
            key: "k".to_string()
        })
    );
    store.set("k", vec![], plain()).unwrap();
    assert_eq!(
        store.set("k", vec![], both.clone()),
        Err(StoreError::KeyAlreadyExists {
            key: "k".to_string()
        })
    );
    store.set("e", vec![], ttl(5)).unwrap();
    store.clock().advance(5);
    assert_eq!(
        store.set("e", vec![], both),
        Err(StoreError::KeyNotFound {
            key: "e".to_string()
        })
    );
}

#[test]
fn only_if_absent_checked_before_expected_version() {
    let mut store = store_at(0);
    store.set("k", vec![], plain()).unwrap();
    let opts = SetOptions {
        only_if_absent: true,
        expected_version: Some(99),
        ..SetOptions::default()
    };
    assert_eq!(
        store.set("k", vec![], opts),
        Err(StoreError::KeyAlreadyExists {
            key: "k".to_string()
        })
    );
}

#[test]
fn only_if_present_checked_before_expected_version() {
    let mut store = store_at(0);
    let opts = SetOptions {
        only_if_present: true,
        expected_version: Some(1),
        ..SetOptions::default()
    };
    assert_eq!(
        store.set("k", vec![], opts),
        Err(StoreError::KeyNotFound {
            key: "k".to_string()
        })
    );
}

#[test]
fn only_if_absent_with_expected_version_on_absent_key() {
    let mut store = store_at(0);
    let opts = SetOptions {
        only_if_absent: true,
        expected_version: Some(1),
        ..SetOptions::default()
    };
    assert_eq!(store.set("k", vec![], opts), Err(mismatch("k", 1, None)));
    assert!(store.is_empty());
}

#[test]
fn only_if_present_with_expected_version_combined() {
    let mut store = store_at(0);
    store.set("k", b"a".to_vec(), plain()).unwrap();
    let ok = SetOptions {
        only_if_present: true,
        expected_version: Some(1),
        ttl_ms: Some(50),
        ..SetOptions::default()
    };
    let meta = store.set("k", b"b".to_vec(), ok).unwrap();
    assert_eq!(
        meta,
        EntryMeta {
            version: 2,
            expires_at_ms: Some(50)
        }
    );
    let bad = SetOptions {
        only_if_present: true,
        expected_version: Some(1),
        ..SetOptions::default()
    };
    assert_eq!(store.set("k", b"c".to_vec(), bad), Err(mismatch("k", 1, Some(2))));
    assert_eq!(value_of(&store, "k"), Some(b"b".to_vec()));
}

#[test]
fn failed_set_does_not_mutate_state() {
    let mut store = store_at(0);
    store.set("a", b"a1".to_vec(), plain()).unwrap();
    store.set("a", b"a2".to_vec(), plain()).unwrap();
    store.set("b", b"b1".to_vec(), ttl(100)).unwrap();
    let before_entries = store.scan_prefix("", None);
    let before_len = store.len();

    let failures = vec![
        ("", plain()),
        ("a", if_absent()),
        ("missing", if_present()),
        ("a", if_version(1)),
        ("missing", if_version(1)),
        (
            "b",
            SetOptions {
                ttl_ms: Some(1),
                expected_version: Some(9),
                ..SetOptions::default()
            },
        ),
    ];
    for (key, opts) in failures {
        assert!(store.set(key, b"bad".to_vec(), opts).is_err());
    }

    assert_eq!(store.scan_prefix("", None), before_entries);
    assert_eq!(store.len(), before_len);
    assert_eq!(store.get("missing").unwrap(), None);
    // a later successful overwrite continues the original version sequence
    assert_eq!(store.set("a", b"a3".to_vec(), plain()).unwrap().version, 3);
    // b keeps its original TTL
    store.clock().set(99);
    assert!(store.get("b").unwrap().is_some());
    store.clock().set(100);
    assert!(store.get("b").unwrap().is_none());
}

#[test]
fn failed_set_inside_transaction_does_not_mutate_state() {
    let mut store = store_at(0);
    store.set("a", b"a1".to_vec(), plain()).unwrap();
    store.begin();
    store.set("t", b"t1".to_vec(), plain()).unwrap();
    let before = store.scan_prefix("", None);

    assert!(store.set("a", b"x".to_vec(), if_absent()).is_err());
    assert!(store.set("t", b"x".to_vec(), if_version(7)).is_err());
    assert!(store.set("nope", b"x".to_vec(), if_present()).is_err());

    assert_eq!(store.scan_prefix("", None), before);
    assert_eq!(store.len(), 2);
    store.commit().unwrap();
    assert_eq!(value_of(&store, "a"), Some(b"a1".to_vec()));
    assert_eq!(version_of(&store, "a"), Some(1));
    assert_eq!(value_of(&store, "t"), Some(b"t1".to_vec()));
    assert_eq!(store.get("nope").unwrap(), None);
}

// ---------- delete_if_version ----------

#[test]
fn delete_if_version_matching() {
    let mut store = store_at(0);
    store.set("k", vec![], plain()).unwrap();
    store.set("k", vec![], plain()).unwrap();
    assert_eq!(store.delete_if_version("k", 2), Ok(true));
    assert_eq!(store.get("k").unwrap(), None);
    assert!(store.is_empty());
}

#[test]
fn delete_if_version_mismatched() {
    let mut store = store_at(0);
    store.set("k", b"v".to_vec(), plain()).unwrap();
    assert_eq!(store.delete_if_version("k", 2), Err(mismatch("k", 2, Some(1))));
    assert_eq!(store.delete_if_version("k", 0), Err(mismatch("k", 0, Some(1))));
    assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
    assert_eq!(store.len(), 1);
}

#[test]
fn delete_if_version_absent() {
    let mut store = store_at(0);
    assert_eq!(store.delete_if_version("k", 1), Err(mismatch("k", 1, None)));
}

#[test]
fn delete_if_version_expired() {
    let mut store = store_at(0);
    store.set("k", vec![], ttl(10)).unwrap();
    store.clock().advance(10);
    assert_eq!(store.delete_if_version("k", 1), Err(mismatch("k", 1, None)));
}

#[test]
fn delete_if_version_after_delete() {
    let mut store = store_at(0);
    store.set("k", vec![], plain()).unwrap();
    assert_eq!(store.delete("k"), Ok(true));
    assert_eq!(store.delete_if_version("k", 1), Err(mismatch("k", 1, None)));
}

// ---------- scan_prefix ----------

fn seeded() -> KvStore<ManualClock> {
    let mut store = store_at(0);
    for k in ["user:2", "order:1", "user:10", "user:1", "u", "users", "order:2"] {
        store.set(k, k.as_bytes().to_vec(), plain()).unwrap();
    }
    store
}

#[test]
fn scan_empty_prefix_returns_all_sorted() {
    let store = seeded();
    let all = store.scan_prefix("", None);
    assert_eq!(
        keys(&all),
        vec!["order:1", "order:2", "u", "user:1", "user:10", "user:2", "users"]
    );
    for e in &all {
        assert_eq!(e.value, e.key.as_bytes().to_vec());
        assert_eq!(e.meta.version, 1);
    }
}

#[test]
fn scan_specific_prefix() {
    let store = seeded();
    assert_eq!(
        keys(&store.scan_prefix("user:", None)),
        vec!["user:1", "user:10", "user:2"]
    );
    assert_eq!(
        keys(&store.scan_prefix("user", None)),
        vec!["user:1", "user:10", "user:2", "users"]
    );
    assert_eq!(keys(&store.scan_prefix("order:", None)), vec!["order:1", "order:2"]);
    assert_eq!(keys(&store.scan_prefix("user:1", None)), vec!["user:1", "user:10"]);
    assert!(store.scan_prefix("zzz", None).is_empty());
    assert!(store.scan_prefix("user:100", None).is_empty());
}

#[test]
fn scan_orders_by_string_cmp() {
    let mut store = store_at(0);
    let input = ["b", "B", "a", "aa", "A", "ab", "a0", "é", "z"];
    for k in input {
        store.set(k, vec![], plain()).unwrap();
    }
    let mut expected: Vec<String> = input.iter().map(|s| s.to_string()).collect();
    expected.sort();
    assert_eq!(keys(&store.scan_prefix("", None)), expected);
}

#[test]
fn scan_limit_zero_returns_empty() {
    let store = seeded();
    assert!(store.scan_prefix("", Some(0)).is_empty());
    assert!(store.scan_prefix("user", Some(0)).is_empty());
}

#[test]
fn scan_limit_n_returns_first_n_in_order() {
    let store = seeded();
    assert_eq!(keys(&store.scan_prefix("user", Some(2))), vec!["user:1", "user:10"]);
    assert_eq!(keys(&store.scan_prefix("", Some(1))), vec!["order:1"]);
    assert_eq!(store.scan_prefix("user", Some(100)).len(), 4);
    assert_eq!(store.scan_prefix("order", Some(2)).len(), 2);
}

#[test]
fn scan_excludes_expired_keys() {
    let mut store = store_at(0);
    store.set("p:a", vec![], plain()).unwrap();
    store.set("p:b", vec![], ttl(10)).unwrap();
    store.set("p:c", vec![], plain()).unwrap();
    store.set("p:d", vec![], ttl(0)).unwrap();
    assert_eq!(keys(&store.scan_prefix("p:", None)), vec!["p:a", "p:b", "p:c"]);
    store.clock().advance(10);
    assert_eq!(keys(&store.scan_prefix("p:", None)), vec!["p:a", "p:c"]);
    // limit applies to live entries only
    assert_eq!(keys(&store.scan_prefix("p:", Some(2))), vec!["p:a", "p:c"]);
}

#[test]
fn scan_excludes_deleted_keys() {
    let mut store = seeded();
    store.delete("user:10").unwrap();
    assert_eq!(keys(&store.scan_prefix("user:", None)), vec!["user:1", "user:2"]);
}

#[test]
fn scan_reflects_transaction_writes_and_deletes_without_duplicates() {
    let mut store = store_at(0);
    for k in ["k1", "k2", "k3", "k5"] {
        store.set(k, b"base".to_vec(), plain()).unwrap();
    }
    store.begin();
    store.set("k1", b"tx".to_vec(), plain()).unwrap(); // update
    assert_eq!(store.delete("k2"), Ok(true)); // delete
    store.set("k4", b"tx".to_vec(), plain()).unwrap(); // insert
    store.set("j0", b"tx".to_vec(), plain()).unwrap(); // insert, other prefix

    let scanned = store.scan_prefix("k", None);
    assert_eq!(keys(&scanned), vec!["k1", "k3", "k4", "k5"]);
    assert_eq!(scanned[0].value, b"tx".to_vec());
    assert_eq!(scanned[0].meta.version, 2);
    assert_eq!(scanned[1].value, b"base".to_vec());
    assert_eq!(scanned[2].value, b"tx".to_vec());
    assert_eq!(scanned[2].meta.version, 1);

    assert_eq!(keys(&store.scan_prefix("", None)), vec!["j0", "k1", "k3", "k4", "k5"]);
    assert_eq!(keys(&store.scan_prefix("k", Some(2))), vec!["k1", "k3"]);
    assert_eq!(keys(&store.scan_prefix("k", Some(3))), vec!["k1", "k3", "k4"]);
    assert_eq!(store.len(), 5);

    store.rollback().unwrap();
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["k1", "k2", "k3", "k5"]);
    for e in store.scan_prefix("", None) {
        assert_eq!(e.value, b"base".to_vec());
        assert_eq!(e.meta.version, 1);
    }
}

#[test]
fn scan_and_len_across_nested_layers_without_duplicates() {
    let mut store = store_at(0);
    store.set("a", b"0".to_vec(), plain()).unwrap();
    store.set("b", b"0".to_vec(), plain()).unwrap();
    store.set("c", b"0".to_vec(), plain()).unwrap();

    store.begin();
    store.set("a", b"1".to_vec(), plain()).unwrap();
    store.delete("b").unwrap();
    store.set("d", b"1".to_vec(), plain()).unwrap();

    store.begin();
    store.set("a", b"2".to_vec(), plain()).unwrap();
    store.set("b", b"2".to_vec(), plain()).unwrap(); // re-create over outer tombstone
    store.delete("c").unwrap();
    store.set("d", b"2".to_vec(), plain()).unwrap();

    let scanned = store.scan_prefix("", None);
    assert_eq!(keys(&scanned), vec!["a", "b", "d"]);
    let vals: Vec<Vec<u8>> = scanned.iter().map(|e| e.value.clone()).collect();
    assert_eq!(vals, vec![b"2".to_vec(), b"2".to_vec(), b"2".to_vec()]);
    let vers: Vec<u64> = scanned.iter().map(|e| e.meta.version).collect();
    assert_eq!(vers, vec![3, 1, 2]);
    assert_eq!(store.len(), 3);

    store.rollback().unwrap();
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["a", "c", "d"]);
    assert_eq!(store.len(), 3);
}

#[test]
fn scan_in_transaction_excludes_expired_tx_entries() {
    let mut store = store_at(0);
    store.set("p:base", vec![], plain()).unwrap();
    store.begin();
    store.set("p:tx", vec![], ttl(10)).unwrap();
    assert_eq!(keys(&store.scan_prefix("p:", None)), vec!["p:base", "p:tx"]);
    store.clock().advance(10);
    assert_eq!(keys(&store.scan_prefix("p:", None)), vec!["p:base"]);
    assert_eq!(store.len(), 1);
}

// ---------- transactions: basics ----------

#[test]
fn commit_and_rollback_without_transaction_fail() {
    let mut store = store_at(0);
    assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
    assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    assert_eq!(store.tx_depth(), 0);

    store.begin();
    store.commit().unwrap();
    assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
    store.begin();
    store.rollback().unwrap();
    assert_eq!(store.rollback(), Err(StoreError::NoActiveTransaction));
    assert_eq!(store.tx_depth(), 0);
}

#[test]
fn tx_depth_tracks_begin_commit_rollback() {
    let mut store = store_at(0);
    assert_eq!(store.tx_depth(), 0);
    store.begin();
    assert_eq!(store.tx_depth(), 1);
    store.begin();
    assert_eq!(store.tx_depth(), 2);
    store.begin();
    assert_eq!(store.tx_depth(), 3);
    store.commit().unwrap();
    assert_eq!(store.tx_depth(), 2);
    store.rollback().unwrap();
    assert_eq!(store.tx_depth(), 1);
    store.commit().unwrap();
    assert_eq!(store.tx_depth(), 0);
}

#[test]
fn single_tx_read_your_writes_and_commit() {
    let mut store = store_at(0);
    store.set("base", b"b".to_vec(), plain()).unwrap();
    store.begin();
    let meta = store.set("new", b"n".to_vec(), plain()).unwrap();
    assert_eq!(meta.version, 1);
    let meta = store.set("base", b"b2".to_vec(), plain()).unwrap();
    assert_eq!(meta.version, 2);
    assert_eq!(value_of(&store, "new"), Some(b"n".to_vec()));
    assert_eq!(value_of(&store, "base"), Some(b"b2".to_vec()));
    assert_eq!(version_of(&store, "base"), Some(2));
    assert_eq!(store.len(), 2);

    store.commit().unwrap();
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(value_of(&store, "new"), Some(b"n".to_vec()));
    assert_eq!(value_of(&store, "base"), Some(b"b2".to_vec()));
    assert_eq!(version_of(&store, "base"), Some(2));
    assert_eq!(store.len(), 2);
}

#[test]
fn single_tx_rollback_discards_everything() {
    let mut store = store_at(0);
    store.set("a", b"a".to_vec(), plain()).unwrap();
    store.set("b", b"b".to_vec(), plain()).unwrap();
    store.begin();
    store.set("a", b"a2".to_vec(), plain()).unwrap();
    store.delete("b").unwrap();
    store.set("c", b"c".to_vec(), plain()).unwrap();
    store.rollback().unwrap();

    assert_eq!(store.tx_depth(), 0);
    assert_eq!(value_of(&store, "a"), Some(b"a".to_vec()));
    assert_eq!(version_of(&store, "a"), Some(1));
    assert_eq!(value_of(&store, "b"), Some(b"b".to_vec()));
    assert_eq!(store.get("c").unwrap(), None);
    assert_eq!(store.len(), 2);
}

#[test]
fn tx_delete_shadows_base() {
    let mut store = store_at(0);
    store.set("k", b"v".to_vec(), plain()).unwrap();
    store.set("other", b"o".to_vec(), plain()).unwrap();
    store.begin();
    assert_eq!(store.delete("k"), Ok(true));
    assert_eq!(store.get("k").unwrap(), None);
    assert_eq!(store.delete("k"), Ok(false));
    assert_eq!(store.delete_if_version("k", 1), Err(mismatch("k", 1, None)));
    assert_eq!(store.len(), 1);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["other"]);
    assert_eq!(
        store.set("k", vec![], if_present()),
        Err(StoreError::KeyNotFound {
            key: "k".to_string()
        })
    );
    store.commit().unwrap();
    assert_eq!(store.get("k").unwrap(), None);
    assert_eq!(store.len(), 1);
}

#[test]
fn tx_delete_then_recreate_resets_version() {
    let mut store = store_at(0);
    store.set("k", b"1".to_vec(), plain()).unwrap();
    store.set("k", b"2".to_vec(), plain()).unwrap();
    store.begin();
    store.delete("k").unwrap();
    let meta = store.set("k", b"3".to_vec(), if_absent()).unwrap();
    assert_eq!(meta.version, 1);
    store.commit().unwrap();
    assert_eq!(value_of(&store, "k"), Some(b"3".to_vec()));
    assert_eq!(version_of(&store, "k"), Some(1));
}

#[test]
fn tx_delete_of_tx_only_key() {
    let mut store = store_at(0);
    store.begin();
    store.set("t", vec![], plain()).unwrap();
    assert_eq!(store.len(), 1);
    assert_eq!(store.delete("t"), Ok(true));
    assert_eq!(store.get("t").unwrap(), None);
    assert!(store.is_empty());
    store.commit().unwrap();
    assert_eq!(store.get("t").unwrap(), None);
    assert!(store.is_empty());
}

#[test]
fn is_empty_reflects_transaction_view() {
    let mut store = store_at(0);
    store.set("only", vec![], plain()).unwrap();
    store.begin();
    store.delete("only").unwrap();
    assert!(store.is_empty());
    assert_eq!(store.len(), 0);
    store.rollback().unwrap();
    assert!(!store.is_empty());

    let mut empty = store_at(0);
    empty.begin();
    empty.set("x", vec![], plain()).unwrap();
    assert!(!empty.is_empty());
    empty.rollback().unwrap();
    assert!(empty.is_empty());
}

#[test]
fn conditional_ops_in_tx_use_tx_view() {
    let mut store = store_at(0);
    store.set("k", b"v".to_vec(), plain()).unwrap();
    store.begin();
    store.set("k", b"v2".to_vec(), plain()).unwrap(); // version 2 in tx
    assert_eq!(
        store.set("k", vec![], if_version(1)),
        Err(mismatch("k", 1, Some(2)))
    );
    assert_eq!(store.set("k", b"v3".to_vec(), if_version(2)).unwrap().version, 3);
    assert_eq!(store.delete_if_version("k", 2), Err(mismatch("k", 2, Some(3))));
    assert_eq!(store.delete_if_version("k", 3), Ok(true));
    assert_eq!(store.get("k").unwrap(), None);
    store.rollback().unwrap();
    assert_eq!(value_of(&store, "k"), Some(b"v".to_vec()));
    assert_eq!(version_of(&store, "k"), Some(1));
}

#[test]
fn tx_sees_base_expiry() {
    let mut store = store_at(0);
    store.set("k", b"v".to_vec(), ttl(10)).unwrap();
    store.begin();
    assert!(store.get("k").unwrap().is_some());
    store.clock().advance(10);
    assert_eq!(store.get("k").unwrap(), None);
    assert_eq!(store.len(), 0);
    assert_eq!(store.set("k", b"n".to_vec(), if_absent()).unwrap().version, 1);
    store.commit().unwrap();
    assert_eq!(value_of(&store, "k"), Some(b"n".to_vec()));
    assert_eq!(version_of(&store, "k"), Some(1));
}

#[test]
fn tx_ttl_is_preserved_through_commit() {
    let mut store = store_at(100);
    store.begin();
    let meta = store.set("k", b"v".to_vec(), ttl(50)).unwrap();
    assert_eq!(meta.expires_at_ms, Some(150));
    store.commit().unwrap();
    let e = store.get("k").unwrap().unwrap();
    assert_eq!(e.meta.expires_at_ms, Some(150));
    store.clock().set(150);
    assert_eq!(store.get("k").unwrap(), None);
}

// ---------- transactions: nested depth 2 ----------

#[test]
fn nested_depth2_read_your_writes() {
    let mut store = store_at(0);
    store.set("k", b"base".to_vec(), plain()).unwrap();
    store.begin();
    store.set("k", b"outer".to_vec(), plain()).unwrap();
    store.set("o", b"outer".to_vec(), plain()).unwrap();
    store.begin();
    assert_eq!(value_of(&store, "k"), Some(b"outer".to_vec()));
    assert_eq!(value_of(&store, "o"), Some(b"outer".to_vec()));
    store.set("k", b"inner".to_vec(), plain()).unwrap();
    store.set("i", b"inner".to_vec(), plain()).unwrap();
    assert_eq!(value_of(&store, "k"), Some(b"inner".to_vec()));
    assert_eq!(version_of(&store, "k"), Some(3));
    assert_eq!(value_of(&store, "i"), Some(b"inner".to_vec()));
    assert_eq!(store.len(), 3);
}

#[test]
fn nested_depth2_inner_delete_shadows_outer_and_base() {
    let mut store = store_at(0);
    store.set("b", b"base".to_vec(), plain()).unwrap();
    store.begin();
    store.set("o", b"outer".to_vec(), plain()).unwrap();
    store.begin();
    assert_eq!(store.delete("b"), Ok(true));
    assert_eq!(store.delete("o"), Ok(true));
    assert_eq!(store.get("b").unwrap(), None);
    assert_eq!(store.get("o").unwrap(), None);
    assert!(store.is_empty());
    assert!(store.scan_prefix("", None).is_empty());

    store.rollback().unwrap();
    assert_eq!(value_of(&store, "b"), Some(b"base".to_vec()));
    assert_eq!(value_of(&store, "o"), Some(b"outer".to_vec()));
    assert_eq!(store.len(), 2);
}

#[test]
fn nested_depth2_inner_commit_outer_rollback() {
    let mut store = store_at(0);
    store.set("k", b"base".to_vec(), plain()).unwrap();
    store.set("d", b"base".to_vec(), plain()).unwrap();
    store.begin();
    store.set("o", b"outer".to_vec(), plain()).unwrap();
    store.begin();
    store.set("k", b"inner".to_vec(), plain()).unwrap();
    store.set("i", b"inner".to_vec(), plain()).unwrap();
    store.delete("d").unwrap();
    store.commit().unwrap();

    // inner merged into outer: still visible at depth 1
    assert_eq!(store.tx_depth(), 1);
    assert_eq!(value_of(&store, "k"), Some(b"inner".to_vec()));
    assert_eq!(value_of(&store, "i"), Some(b"inner".to_vec()));
    assert_eq!(store.get("d").unwrap(), None);
    assert_eq!(store.len(), 3);

    store.rollback().unwrap();
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(value_of(&store, "k"), Some(b"base".to_vec()));
    assert_eq!(version_of(&store, "k"), Some(1));
    assert_eq!(value_of(&store, "d"), Some(b"base".to_vec()));
    assert_eq!(store.get("i").unwrap(), None);
    assert_eq!(store.get("o").unwrap(), None);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["d", "k"]);
}

#[test]
fn nested_depth2_inner_rollback_outer_commit() {
    let mut store = store_at(0);
    store.set("k", b"base".to_vec(), plain()).unwrap();
    store.set("d", b"base".to_vec(), plain()).unwrap();
    store.begin();
    store.set("o", b"outer".to_vec(), plain()).unwrap();
    store.set("k", b"outer".to_vec(), plain()).unwrap();
    store.begin();
    store.set("k", b"inner".to_vec(), plain()).unwrap();
    store.set("i", b"inner".to_vec(), plain()).unwrap();
    store.delete("d").unwrap();
    store.delete("o").unwrap();
    store.rollback().unwrap();

    assert_eq!(store.tx_depth(), 1);
    assert_eq!(value_of(&store, "k"), Some(b"outer".to_vec()));
    assert_eq!(value_of(&store, "o"), Some(b"outer".to_vec()));
    assert_eq!(value_of(&store, "d"), Some(b"base".to_vec()));
    assert_eq!(store.get("i").unwrap(), None);

    store.commit().unwrap();
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(value_of(&store, "k"), Some(b"outer".to_vec()));
    assert_eq!(version_of(&store, "k"), Some(2));
    assert_eq!(value_of(&store, "o"), Some(b"outer".to_vec()));
    assert_eq!(value_of(&store, "d"), Some(b"base".to_vec()));
    assert_eq!(store.get("i").unwrap(), None);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["d", "k", "o"]);
}

#[test]
fn nested_depth2_full_commit() {
    let mut store = store_at(0);
    store.set("k", b"base".to_vec(), plain()).unwrap();
    store.set("d", b"base".to_vec(), plain()).unwrap();
    store.begin();
    store.set("o", b"outer".to_vec(), plain()).unwrap();
    store.begin();
    store.set("k", b"inner".to_vec(), plain()).unwrap();
    store.delete("d").unwrap();
    store.commit().unwrap();
    store.commit().unwrap();

    assert_eq!(store.tx_depth(), 0);
    assert_eq!(value_of(&store, "k"), Some(b"inner".to_vec()));
    assert_eq!(version_of(&store, "k"), Some(2));
    assert_eq!(value_of(&store, "o"), Some(b"outer".to_vec()));
    assert_eq!(store.get("d").unwrap(), None);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["k", "o"]);
    assert_eq!(store.len(), 2);
    assert_eq!(store.commit(), Err(StoreError::NoActiveTransaction));
}

#[test]
fn nested_inner_recreate_over_outer_tombstone_then_commit() {
    let mut store = store_at(0);
    store.set("k", b"base".to_vec(), plain()).unwrap();
    store.begin();
    store.delete("k").unwrap();
    store.begin();
    assert_eq!(store.get("k").unwrap(), None);
    assert_eq!(store.set("k", b"again".to_vec(), plain()).unwrap().version, 1);
    store.commit().unwrap();
    assert_eq!(value_of(&store, "k"), Some(b"again".to_vec()));
    store.commit().unwrap();
    assert_eq!(value_of(&store, "k"), Some(b"again".to_vec()));
    assert_eq!(version_of(&store, "k"), Some(1));
    assert_eq!(store.len(), 1);
}

// ---------- transactions: nested depth 3 ----------

#[test]
fn nested_depth3_read_your_writes_and_shadowing() {
    let mut store = store_at(0);
    store.set("a", b"0".to_vec(), plain()).unwrap();
    store.set("b", b"0".to_vec(), plain()).unwrap();
    store.begin();
    store.set("a", b"1".to_vec(), plain()).unwrap();
    store.begin();
    store.delete("b").unwrap();
    store.set("c", b"2".to_vec(), plain()).unwrap();
    store.begin();
    assert_eq!(store.tx_depth(), 3);
    assert_eq!(value_of(&store, "a"), Some(b"1".to_vec()));
    assert_eq!(store.get("b").unwrap(), None);
    assert_eq!(value_of(&store, "c"), Some(b"2".to_vec()));
    store.set("a", b"3".to_vec(), plain()).unwrap();
    store.set("b", b"3".to_vec(), plain()).unwrap();
    store.delete("c").unwrap();
    assert_eq!(value_of(&store, "a"), Some(b"3".to_vec()));
    assert_eq!(version_of(&store, "a"), Some(3));
    assert_eq!(value_of(&store, "b"), Some(b"3".to_vec()));
    assert_eq!(version_of(&store, "b"), Some(1));
    assert_eq!(store.get("c").unwrap(), None);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["a", "b"]);

    store.rollback().unwrap();
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["a", "c"]);
    store.rollback().unwrap();
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["a", "b"]);
    assert_eq!(value_of(&store, "a"), Some(b"1".to_vec()));
    store.rollback().unwrap();
    assert_eq!(value_of(&store, "a"), Some(b"0".to_vec()));
    assert_eq!(value_of(&store, "b"), Some(b"0".to_vec()));
    assert_eq!(store.tx_depth(), 0);
}

#[test]
fn nested_depth3_full_commit() {
    let mut store = store_at(0);
    store.set("x", b"0".to_vec(), plain()).unwrap();
    store.set("gone", b"0".to_vec(), plain()).unwrap();
    store.begin();
    store.set("l1", b"1".to_vec(), plain()).unwrap();
    store.set("x", b"1".to_vec(), plain()).unwrap();
    store.begin();
    store.set("l2", b"2".to_vec(), plain()).unwrap();
    store.delete("gone").unwrap();
    store.begin();
    store.set("l3", b"3".to_vec(), plain()).unwrap();
    store.set("x", b"3".to_vec(), plain()).unwrap();
    store.commit().unwrap();
    store.commit().unwrap();
    store.commit().unwrap();

    assert_eq!(store.tx_depth(), 0);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["l1", "l2", "l3", "x"]);
    assert_eq!(value_of(&store, "x"), Some(b"3".to_vec()));
    assert_eq!(version_of(&store, "x"), Some(3));
    assert_eq!(store.get("gone").unwrap(), None);
    assert_eq!(store.len(), 4);
}

#[test]
fn nested_depth3_inner_commits_outer_rollback() {
    let mut store = store_at(0);
    store.set("x", b"0".to_vec(), plain()).unwrap();
    store.begin();
    store.set("l1", vec![], plain()).unwrap();
    store.begin();
    store.set("l2", vec![], plain()).unwrap();
    store.delete("x").unwrap();
    store.begin();
    store.set("l3", vec![], plain()).unwrap();
    store.commit().unwrap();
    store.commit().unwrap();
    assert_eq!(store.tx_depth(), 1);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["l1", "l2", "l3"]);

    store.rollback().unwrap();
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["x"]);
    assert_eq!(value_of(&store, "x"), Some(b"0".to_vec()));
    assert_eq!(version_of(&store, "x"), Some(1));
}

#[test]
fn nested_depth3_middle_rollback_discards_merged_inner() {
    let mut store = store_at(0);
    store.begin();
    store.set("l1", vec![], plain()).unwrap();
    store.begin();
    store.set("l2", vec![], plain()).unwrap();
    store.begin();
    store.set("l3", vec![], plain()).unwrap();
    store.commit().unwrap(); // l3 merged into level 2
    store.rollback().unwrap(); // level 2 (with l3) discarded
    assert_eq!(store.tx_depth(), 1);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["l1"]);
    store.commit().unwrap();
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["l1"]);
    assert_eq!(store.len(), 1);
}

#[test]
fn nested_depth3_inner_rollback_outer_commits() {
    let mut store = store_at(0);
    store.set("x", b"0".to_vec(), plain()).unwrap();
    store.begin();
    store.set("l1", vec![], plain()).unwrap();
    store.begin();
    store.set("l2", vec![], plain()).unwrap();
    store.begin();
    store.set("l3", vec![], plain()).unwrap();
    store.delete("x").unwrap();
    store.rollback().unwrap();
    store.commit().unwrap();
    store.commit().unwrap();

    assert_eq!(store.tx_depth(), 0);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["l1", "l2", "x"]);
    assert_eq!(value_of(&store, "x"), Some(b"0".to_vec()));
}

// ---------- purge_expired inside transactions ----------

#[test]
fn purge_in_transaction_only_touches_innermost_layer() {
    let mut store = store_at(0);
    store.set("base_exp", vec![], ttl(10)).unwrap();
    store.set("base_live", vec![], plain()).unwrap();
    store.begin();
    store.set("tx1_exp", vec![], ttl(10)).unwrap();
    store.begin();
    store.set("tx2_exp_a", vec![], ttl(10)).unwrap();
    store.set("tx2_exp_b", vec![], ttl(5)).unwrap();
    store.set("tx2_live", vec![], plain()).unwrap();
    store.clock().advance(10);

    assert_eq!(store.len(), 2); // base_live, tx2_live
    assert_eq!(store.purge_expired(), 2);
    assert_eq!(store.purge_expired(), 0);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["base_live", "tx2_live"]);

    store.commit().unwrap();
    assert_eq!(store.tx_depth(), 1);
    assert_eq!(store.purge_expired(), 1); // tx1_exp
    assert_eq!(store.purge_expired(), 0);

    store.commit().unwrap();
    assert_eq!(store.tx_depth(), 0);
    assert_eq!(store.purge_expired(), 1); // base_exp
    assert_eq!(store.purge_expired(), 0);
    assert_eq!(keys(&store.scan_prefix("", None)), vec!["base_live", "tx2_live"]);
}

#[test]
fn purge_in_transaction_leaves_base_after_rollback() {
    let mut store = store_at(0);
    store.set("b1", vec![], ttl(10)).unwrap();
    store.set("b2", vec![], ttl(10)).unwrap();
    store.begin();
    store.set("t", vec![], ttl(10)).unwrap();
    store.clock().advance(10);
    assert_eq!(store.purge_expired(), 1);
    store.rollback().unwrap();
    assert_eq!(store.purge_expired(), 2);
    assert!(store.is_empty());
}

#[test]
fn purge_in_empty_transaction_returns_zero() {
    let mut store = store_at(0);
    store.set("b", vec![], ttl(1)).unwrap();
    store.clock().advance(1);
    store.begin();
    assert_eq!(store.purge_expired(), 0);
    store.commit().unwrap();
    assert_eq!(store.purge_expired(), 1);
}

// ---------- StoreError ----------

#[test]
fn store_error_display_is_distinct_and_mentions_key() {
    let errs = vec![
        StoreError::EmptyKey,
        StoreError::NoActiveTransaction,
        StoreError::VersionMismatch {
            key: "vm_key".to_string(),
            expected: 3,
            actual: Some(4),
        },
        StoreError::VersionMismatch {
            key: "vm_key".to_string(),
            expected: 3,
            actual: None,
        },
        StoreError::KeyAlreadyExists {
            key: "exists_key".to_string(),
        },
        StoreError::KeyNotFound {
            key: "missing_key".to_string(),
        },
    ];
    let msgs: Vec<String> = errs.iter().map(|e| e.to_string()).collect();
    for m in &msgs {
        assert!(!m.trim().is_empty());
    }
    // The five variants produce distinct messages.
    let variant_msgs = [&msgs[0], &msgs[1], &msgs[2], &msgs[4], &msgs[5]];
    for i in 0..variant_msgs.len() {
        for j in (i + 1)..variant_msgs.len() {
            assert_ne!(variant_msgs[i], variant_msgs[j]);
        }
    }
    assert!(msgs[2].contains("vm_key"));
    assert!(msgs[3].contains("vm_key"));
    assert!(msgs[4].contains("exists_key"));
    assert!(msgs[5].contains("missing_key"));
}

#[test]
fn store_error_implements_std_error() {
    fn as_error(e: &StoreError) -> &dyn std::error::Error {
        e
    }
    let e = StoreError::KeyNotFound {
        key: "k".to_string(),
    };
    assert_eq!(as_error(&e).to_string(), e.to_string());
    let boxed: Box<dyn std::error::Error + Send + Sync> = Box::new(e.clone());
    assert!(!boxed.to_string().is_empty());
}

#[test]
fn store_error_is_clone_and_eq() {
    let e = mismatch("k", 1, Some(2));
    assert_eq!(e.clone(), e);
    assert_ne!(e, mismatch("k", 1, None));
}
