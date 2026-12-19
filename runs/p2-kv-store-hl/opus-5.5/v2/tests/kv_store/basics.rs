use p2_kv_store::{Entry, EntryMeta, KvError, WriteOptions};

use crate::{store, value_of};

#[test]
fn put_then_get_returns_full_entry() {
    let mut store = store();

    let meta = store.put("user:1", b"alice".to_vec()).unwrap();

    assert_eq!(meta, EntryMeta { version: 1, expires_at: None });
    assert_eq!(
        store.get("user:1").unwrap(),
        Some(&Entry {
            key: "user:1".into(),
            value: b"alice".to_vec(),
            version: 1,
            expires_at: None,
        })
    );
}

#[test]
fn arbitrary_bytes_and_unicode_keys_round_trip() {
    let mut store = store();
    let bytes = vec![0u8, 255, 10, 0, 128];

    store.put("ключ/鍵", bytes.clone()).unwrap();
    store.put("empty-value", Vec::new()).unwrap();

    assert_eq!(value_of(&store, "ключ/鍵"), Some(bytes));
    assert_eq!(value_of(&store, "empty-value"), Some(Vec::new()));
}

#[test]
fn missing_key_reads_as_absent_not_error() {
    let store = store();

    assert_eq!(store.get("missing"), Ok(None));
}

#[test]
fn overwrite_increments_version_and_replaces_value() {
    let mut store = store();

    let versions: Vec<u64> = ["a", "b", "c"]
        .iter()
        .map(|value| store.put("k", value.as_bytes()).unwrap().version)
        .collect();

    assert_eq!(versions, vec![1, 2, 3]);
    assert_eq!(value_of(&store, "k"), Some(b"c".to_vec()));
}

#[test]
fn default_write_options_match_plain_put() {
    let mut store = store();

    let meta = store.put_with("k", b"v".to_vec(), WriteOptions::default()).unwrap();

    assert_eq!(meta, EntryMeta { version: 1, expires_at: None });
}

#[test]
fn delete_reports_whether_live_key_existed() {
    let mut store = store();
    store.put("k", b"v".to_vec()).unwrap();

    assert_eq!(store.delete("k"), Ok(true));
    assert_eq!(store.get("k"), Ok(None));
    assert_eq!(store.delete("k"), Ok(false));
    assert_eq!(store.delete("never"), Ok(false));
}

#[test]
fn recreating_deleted_key_restarts_at_version_one() {
    let mut store = store();
    store.put("k", b"v1".to_vec()).unwrap();
    store.put("k", b"v2".to_vec()).unwrap();
    store.delete("k").unwrap();

    assert_eq!(store.put("k", b"v3".to_vec()).unwrap().version, 1);
}

#[test]
fn len_and_is_empty_track_live_keys() {
    let mut store = store();
    assert_eq!((store.len(), store.is_empty()), (0, true));

    store.put("a", b"1".to_vec()).unwrap();
    store.put("b", b"2".to_vec()).unwrap();
    store.put("a", b"3".to_vec()).unwrap();
    assert_eq!((store.len(), store.is_empty()), (2, false));

    store.delete("a").unwrap();
    store.delete("b").unwrap();
    assert_eq!((store.len(), store.is_empty()), (0, true));
}

#[test]
fn empty_key_is_rejected_by_point_operations() {
    let mut store = store();

    assert_eq!(store.get(""), Err(KvError::EmptyKey));
    assert_eq!(store.put("", b"v".to_vec()), Err(KvError::EmptyKey));
    assert_eq!(
        store.put_with(
            "",
            b"v".to_vec(),
            WriteOptions {
                only_if_absent: true,
                expected_version: Some(1),
                ..WriteOptions::default()
            },
        ),
        Err(KvError::EmptyKey)
    );
    assert_eq!(store.delete(""), Err(KvError::EmptyKey));
    assert_eq!(store.delete_if_version("", 1), Err(KvError::EmptyKey));
    assert!(store.is_empty());
}

#[test]
fn queries_work_through_shared_reference() {
    let mut store = store();
    store.put("k", b"v".to_vec()).unwrap();
    let shared = &store;

    assert!(shared.get("k").unwrap().is_some());
    assert_eq!(shared.scan_prefix("", None).len(), 1);
    assert_eq!((shared.len(), shared.is_empty(), shared.depth()), (1, false, 0));
    shared.clock().advance(5);
    assert_eq!(shared.now(), crate::START_MS + 5);
}
