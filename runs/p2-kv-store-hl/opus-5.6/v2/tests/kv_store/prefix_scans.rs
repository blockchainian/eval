use p2_kv_store::WriteOptions;

use crate::{new_manual_store, scan_keys};

#[test]
fn empty_prefix_returns_all_keys_in_lexicographical_order() {
    let mut store = new_manual_store();
    for key in ["b", "a10", "é", "a2", "a", "B"] {
        store.set(key, "1").unwrap();
    }

    let keys = scan_keys(&store, "", None);

    assert_eq!(keys, ["B", "a", "a10", "a2", "b", "é"]);
}

#[test]
fn specific_prefix_returns_only_matching_keys() {
    let mut store = new_manual_store();
    for key in ["user:2", "user", "user:", "user;1", "users:1", "user:1"] {
        store.set(key, "1").unwrap();
    }

    let keys = scan_keys(&store, "user:", None);

    assert_eq!(keys, ["user:", "user:1", "user:2"]);
}

#[test]
fn unmatched_prefix_returns_no_entries() {
    let mut store = new_manual_store();
    store.set("a", "1").unwrap();

    let keys = scan_keys(&store, "z", None);

    assert!(keys.is_empty());
}

#[test]
fn limit_caps_the_number_of_returned_entries() {
    let mut store = new_manual_store();
    for key in ["c", "a", "b"] {
        store.set(key, "1").unwrap();
    }

    assert!(scan_keys(&store, "", Some(0)).is_empty());
    assert_eq!(scan_keys(&store, "", Some(2)), ["a", "b"]);
    assert_eq!(scan_keys(&store, "", Some(10)), ["a", "b", "c"]);
}

#[test]
fn expired_entries_are_skipped_without_consuming_the_limit() {
    let mut store = new_manual_store();
    store
        .set_with("a", "1", WriteOptions::new().ttl_millis(100))
        .unwrap();
    store.set("b", "1").unwrap();
    store.set("c", "1").unwrap();
    store.clock().advance(100);

    let keys = scan_keys(&store, "", Some(2));

    assert_eq!(keys, ["b", "c"]);
}

#[test]
fn transactional_deletes_are_skipped_without_consuming_the_limit() {
    let mut store = new_manual_store();
    for key in ["a", "b", "c"] {
        store.set(key, "1").unwrap();
    }
    store.begin_transaction();
    store.delete("a").unwrap();

    let keys = scan_keys(&store, "", Some(2));

    assert_eq!(keys, ["b", "c"]);
}

#[test]
fn uncommitted_writes_are_merged_in_order_without_duplicates() {
    let mut store = new_manual_store();
    store.set("a", "base").unwrap();
    store.set("c", "base").unwrap();
    store.begin_transaction();
    store.set("b", "outer").unwrap();
    store.set("c", "outer").unwrap();
    store.begin_transaction();
    store.set("c", "inner").unwrap();
    store.set("d", "inner").unwrap();

    let entries: Vec<(&str, &[u8])> = store
        .scan_prefix("", None)
        .into_iter()
        .map(|entry| (entry.key(), entry.value()))
        .collect();

    let expected_entries: [(&str, &[u8]); 4] = [
        ("a", b"base"),
        ("b", b"outer"),
        ("c", b"inner"),
        ("d", b"inner"),
    ];
    assert_eq!(entries, expected_entries);
}

#[test]
fn expired_transactional_write_hides_the_outer_entry() {
    let mut store = new_manual_store();
    store.set("a", "base").unwrap();
    store.begin_transaction();
    store
        .set_with("a", "inner", WriteOptions::new().ttl_millis(100))
        .unwrap();
    store.clock().advance(100);

    let keys = scan_keys(&store, "", None);

    assert!(keys.is_empty());
}
