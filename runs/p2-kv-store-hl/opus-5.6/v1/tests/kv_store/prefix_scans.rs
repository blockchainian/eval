use p2_kv_store::{KvStore, ManualClock};

use crate::support::{all_entries, entry, put_with_ttl, scan_keys, store_at};

fn store_with_keys(keys: &[&str]) -> KvStore<ManualClock> {
    let mut store = store_at(0);
    for key in keys {
        store.put(key, "value").unwrap();
    }

    store
}

#[test]
fn empty_prefix_returns_every_entry_with_its_metadata() {
    let mut store = store_at(0);
    store.put("b", "first").unwrap();
    store.put("b", "second").unwrap();
    put_with_ttl(&mut store, "a", "temporary", 100);

    let entries = all_entries(&store);

    assert_eq!(
        entries,
        [
            entry("a", "temporary", 1, Some(100)),
            entry("b", "second", 2, None),
        ]
    );
}

#[test]
fn keys_are_ordered_lexicographically() {
    let store = store_with_keys(&["b", "a10", "a2", "B", "a", "é"]);

    assert_eq!(
        scan_keys(&store, "", None),
        ["B", "a", "a10", "a2", "b", "é"]
    );
}

#[test]
fn prefix_matches_the_exact_key_and_its_extensions_only() {
    let store = store_with_keys(&["use", "user", "user:1", "user:2", "uses", "v"]);

    assert_eq!(
        scan_keys(&store, "user", None),
        ["user", "user:1", "user:2"]
    );
}

#[test]
fn unmatched_prefix_returns_nothing() {
    let store = store_with_keys(&["a", "c"]);

    assert!(store.scan_prefix("b", None).is_empty());
}

#[test]
fn multi_byte_prefix_excludes_neighboring_characters() {
    // "é" and "ê" share their first UTF-8 byte; U+10FFFF is the last character of all.
    let store = store_with_keys(&["é", "éa", "é\u{10FFFF}", "ê", "e"]);

    assert_eq!(scan_keys(&store, "é", None), ["é", "éa", "é\u{10FFFF}"]);
}

#[test]
fn prefix_ending_in_the_last_character_matches_its_extensions() {
    let store = store_with_keys(&["\u{10FFFE}", "\u{10FFFF}", "\u{10FFFF}a"]);

    assert_eq!(
        scan_keys(&store, "\u{10FFFF}", None),
        ["\u{10FFFF}", "\u{10FFFF}a"]
    );
}

#[test]
fn zero_limit_returns_nothing() {
    let store = store_with_keys(&["a", "b"]);

    assert!(store.scan_prefix("", Some(0)).is_empty());
}

#[test]
fn finite_limit_returns_the_first_matches() {
    let store = store_with_keys(&["k3", "k1", "k2", "a"]);

    assert_eq!(scan_keys(&store, "k", Some(2)), ["k1", "k2"]);
}

#[test]
fn limit_above_the_match_count_returns_every_match() {
    let store = store_with_keys(&["a", "b"]);

    assert_eq!(scan_keys(&store, "", Some(usize::MAX)), ["a", "b"]);
}

#[test]
fn limit_counts_only_live_entries() {
    let mut store = store_with_keys(&["b", "d", "e"]);
    put_with_ttl(&mut store, "a", "temporary", 100);
    put_with_ttl(&mut store, "c", "temporary", 100);
    store.clock().advance_ms(100);

    assert_eq!(scan_keys(&store, "", Some(2)), ["b", "d"]);
}

#[test]
fn transactional_changes_are_reflected_without_duplicates() {
    let mut store = store_with_keys(&["deleted", "kept", "overwritten"]);
    store.begin_transaction();
    store.delete("deleted").unwrap();
    store.put("overwritten", "outer").unwrap();
    store.begin_transaction();
    store.put("overwritten", "inner").unwrap();
    store.put("added", "inner").unwrap();

    let entries = all_entries(&store);

    assert_eq!(
        entries,
        [
            entry("added", "inner", 1, None),
            entry("kept", "value", 1, None),
            entry("overwritten", "inner", 3, None),
        ]
    );
}

#[test]
fn limit_skips_transactionally_deleted_keys() {
    let mut store = store_with_keys(&["a", "b", "c"]);
    store.begin_transaction();
    store.delete("a").unwrap();

    assert_eq!(scan_keys(&store, "", Some(2)), ["b", "c"]);
}
