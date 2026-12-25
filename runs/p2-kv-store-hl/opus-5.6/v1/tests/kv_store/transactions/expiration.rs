use crate::support::{entry, put_with_ttl, store_at};

#[test]
fn stored_entry_expires_while_a_transaction_is_open() {
    let mut store = store_at(0);
    put_with_ttl(&mut store, "key", "stored", 100);
    store.begin_transaction();

    store.clock().advance_ms(100);
    let metadata = store.put("key", "recreated").unwrap();

    assert_eq!(metadata.version, 1);
}

#[test]
fn expired_uncommitted_entry_keeps_hiding_the_stored_entry() {
    let mut store = store_at(0);
    store.put("key", "stored").unwrap();
    store.begin_transaction();
    put_with_ttl(&mut store, "key", "temporary", 100);

    store.clock().advance_ms(100);

    assert_eq!(store.get("key"), Ok(None));
    assert!(store.is_empty());
}

#[test]
fn commit_keeps_the_expiration_set_at_write_time() {
    let mut store = store_at(0);
    store.begin_transaction();
    put_with_ttl(&mut store, "key", "value", 100);
    store.clock().advance_ms(60);

    store.commit().unwrap();

    assert_eq!(
        store.get("key"),
        Ok(Some(entry("key", "value", 1, Some(100))))
    );
}

#[test]
fn rollback_does_not_revive_an_entry_that_expired_meanwhile() {
    let mut store = store_at(0);
    put_with_ttl(&mut store, "key", "stored", 100);
    store.begin_transaction();
    store.put("key", "permanent").unwrap();
    store.clock().advance_ms(100);

    store.rollback().unwrap();

    assert_eq!(store.get("key"), Ok(None));
    assert!(store.is_empty());
}
