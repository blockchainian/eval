use p2_kv_store::{KvStore, ManualClock, WriteOptions};

use crate::{keys, store};

fn seeded() -> KvStore<ManualClock> {
    let mut store = store();
    for key in ["user:2", "order:1", "user:10", "user:1", "username", "admin"] {
        store.put(key, key.as_bytes()).unwrap();
    }
    store
}

#[test]
fn prefixes_and_limits_return_sorted_matches() {
    let store = seeded();
    let all_users = vec!["user:1", "user:10", "user:2"];

    let cases: [(&str, Option<usize>, Vec<&str>); 8] = [
        ("", None, vec!["admin", "order:1", "user:1", "user:10", "user:2", "username"]),
        ("user:", None, all_users.clone()),
        ("user", None, vec!["user:1", "user:10", "user:2", "username"]),
        ("user:1", None, vec!["user:1", "user:10"]),
        ("missing", None, vec![]),
        ("user:", Some(0), vec![]),
        ("user:", Some(2), vec!["user:1", "user:10"]),
        ("user:", Some(10), all_users),
    ];

    for (prefix, limit, expected) in cases {
        assert_eq!(keys(&store.scan_prefix(prefix, limit)), expected, "{prefix:?} limit {limit:?}");
    }
}

#[test]
fn scan_returns_full_entries() {
    let mut store = seeded();
    store.put("user:1", b"again".to_vec()).unwrap();

    let entry = store.scan_prefix("user:1", Some(1))[0];

    assert_eq!((entry.value.as_slice(), entry.version), (&b"again"[..], 2));
}

#[test]
fn scan_excludes_expired_entries() {
    let mut store = seeded();
    let options = WriteOptions {
        ttl_ms: Some(10),
        ..WriteOptions::default()
    };
    store.put_with("user:3", b"temp".to_vec(), options).unwrap();
    assert_eq!(store.scan_prefix("user:", None).len(), 4);

    store.clock().advance(10);

    assert_eq!(keys(&store.scan_prefix("user:", None)), vec!["user:1", "user:10", "user:2"]);
    assert_eq!(keys(&store.scan_prefix("user:", Some(1))), vec!["user:1"]);
}

#[test]
fn scan_reflects_uncommitted_changes_without_duplicates() {
    let mut store = seeded();
    store.begin();
    store.put("user:2", b"tx".to_vec()).unwrap();
    store.put("user:3", b"tx".to_vec()).unwrap();
    store.delete("user:1").unwrap();
    store.begin();
    store.put("user:2", b"tx2".to_vec()).unwrap();
    store.delete("user:10").unwrap();
    store.put("user:0", b"tx2".to_vec()).unwrap();

    let entries = store.scan_prefix("user:", None);

    assert_eq!(keys(&entries), vec!["user:0", "user:2", "user:3"]);
    assert_eq!((entries[1].value.as_slice(), entries[1].version), (&b"tx2"[..], 3));
    assert_eq!(keys(&store.scan_prefix("user:", Some(2))), vec!["user:0", "user:2"]);

    store.rollback().unwrap();
    assert_eq!(keys(&store.scan_prefix("user:", None)), vec!["user:10", "user:2", "user:3"]);
}

#[test]
fn transactional_delete_then_recreate_appears_once() {
    let mut store = seeded();
    store.begin();
    store.delete("admin").unwrap();
    store.begin();
    store.put("admin", b"new".to_vec()).unwrap();

    let entries = store.scan_prefix("admin", None);

    assert_eq!(keys(&entries), vec!["admin"]);
    assert_eq!(entries[0].version, 1);
}
