# Specification: Transactional In-Memory KV Store with TTL (`p2-kv-store`)

## Overview

Implement a zero-dependency Rust in-memory key-value store supporting byte values, per-key TTL expiration via an injected `Clock` trait, optimistic concurrency control (per-key versioning and conditional writes/deletes), ordered prefix scans, and arbitrarily nested transactions with commit and rollback.

## Runtime & Tooling

- Rust edition 2021, zero external crates (`[dependencies]` must remain empty).
- Build & test command: `cargo test`
- Code must compile cleanly without warnings under `cargo test`.

## Directory Structure

```
p2-kv-store/
├── Cargo.toml
├── src/
│   ├── lib.rs            # Crate root: declares modules and re-exports all public types
│   ├── clock.rs          # Clock trait, SystemClock, ManualClock
│   ├── error.rs          # StoreError enum with Display and Error impls
│   ├── types.rs          # EntryMeta, Entry, SetOptions
│   └── store.rs          # KvStore<C: Clock> implementation
└── tests/
    └── store_tests.rs    # Comprehensive integration tests
```

## Public API

### `src/clock.rs`

```rust
pub trait Clock: Send + Sync {
    /// Returns the current timestamp in milliseconds.
    fn now_ms(&self) -> u64;
}

#[derive(Debug, Clone, Copy, Default)]
pub struct SystemClock;
```

- `SystemClock` implements `Clock` by returning current Unix epoch time in milliseconds (`SystemTime::now().duration_since(UNIX_EPOCH)` saturating/defaulting to `0` on error).

```rust
#[derive(Debug)]
pub struct ManualClock { /* internal AtomicU64 */ }
```

- `ManualClock::new(initial_ms: u64) -> Self`
- `ManualClock::advance(&self, delta_ms: u64)` — saturating add (`saturating_add`) to the current timestamp.
- `ManualClock::set(&self, now_ms: u64)` — sets the current timestamp directly.
- `ManualClock` implements `Clock` (`Send + Sync`, interior mutability via `AtomicU64`).

### `src/error.rs`

```rust
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StoreError {
    EmptyKey,
    NoActiveTransaction,
    VersionMismatch {
        key: String,
        expected: u64,
        actual: Option<u64>,
    },
    KeyAlreadyExists {
        key: String,
    },
    KeyNotFound {
        key: String,
    },
}
```

- Implements `std::fmt::Display` (clear, human-readable messages for each variant) and `std::error::Error`.

### `src/types.rs`

```rust
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EntryMeta {
    pub version: u64,
    pub expires_at_ms: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub key: String,
    pub value: Vec<u8>,
    pub meta: EntryMeta,
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct SetOptions {
    pub ttl_ms: Option<u64>,
    pub expected_version: Option<u64>,
    pub only_if_absent: bool,
    pub only_if_present: bool,
}
```

### `src/store.rs`

```rust
pub struct KvStore<C: Clock> { /* private fields */ }
```

Required public methods on `impl<C: Clock> KvStore<C>`:

1. `pub fn new(clock: C) -> Self`
2. `pub fn clock(&self) -> &C`
3. `pub fn get(&self, key: &str) -> Result<Option<Entry>, StoreError>`
4. `pub fn set(&mut self, key: impl Into<String>, value: Vec<u8>, options: SetOptions) -> Result<EntryMeta, StoreError>`
5. `pub fn delete(&mut self, key: &str) -> Result<bool, StoreError>`
6. `pub fn delete_if_version(&mut self, key: &str, expected_version: u64) -> Result<bool, StoreError>`
7. `pub fn scan_prefix(&self, prefix: &str, limit: Option<usize>) -> Vec<Entry>`
8. `pub fn len(&self) -> usize`
9. `pub fn is_empty(&self) -> bool`
10. `pub fn purge_expired(&mut self) -> usize`
11. `pub fn begin(&mut self)`
12. `pub fn commit(&mut self) -> Result<(), StoreError>`
13. `pub fn rollback(&mut self) -> Result<(), StoreError>`
14. `pub fn tx_depth(&self) -> usize`

### `src/lib.rs`

Declares public modules `clock`, `error`, `types`, `store`, and re-exports at the crate root:
`Clock`, `ManualClock`, `SystemClock`, `StoreError`, `Entry`, `EntryMeta`, `SetOptions`, `KvStore`.

## Behavioral Requirements

1. **Key Validation**:
   - Empty key (`""`) returns `Err(StoreError::EmptyKey)` for `get`, `set`, `delete`, and `delete_if_version`.
   - `scan_prefix("", limit)` is valid and scans all currently live keys.
2. **TTL & Expiration**:
   - When `set` is called with `ttl_ms: Some(ttl)`, `expires_at_ms = Some(clock.now_ms().saturating_add(ttl))`.
   - When `ttl_ms: None`, `expires_at_ms = None` (never expires).
   - An entry with `expires_at_ms: Some(ts)` is expired whenever `clock.now_ms() >= ts`.
   - In particular, `ttl_ms: Some(0)` expires immediately (`expires_at_ms == now_ms`, so `now_ms >= expires_at_ms`).
   - Expired entries are invisible to `get`, `scan_prefix`, `len`, `is_empty`, `delete`, `delete_if_version`, and conditional `set` checks (an expired key is treated identically to an absent key).
3. **Per-Key Versioning**:
   - Creating a key (when no live key currently exists, including after deletion or expiration) assigns `version = 1`.
   - Overwriting an existing live key increments its version by `1` (`prev_version + 1`).
4. **Conditional `set` (`SetOptions`)**:
   - Evaluated against the currently visible live state (expired keys count as absent).
   - Validation order:
     1. Empty key -> `Err(StoreError::EmptyKey)`
     2. `only_if_absent` is `true` and a live key exists -> `Err(StoreError::KeyAlreadyExists { key })`
     3. `only_if_present` is `true` and no live key exists -> `Err(StoreError::KeyNotFound { key })`
     4. `expected_version: Some(exp)`:
        - If no live key exists -> `Err(StoreError::VersionMismatch { key, expected: exp, actual: None })`
        - If live key exists with version `v != exp` -> `Err(StoreError::VersionMismatch { key, expected: exp, actual: Some(v) })`
   - Note: if both `only_if_absent` and `only_if_present` are `true`, step 2 or 3 will always fail appropriately (existing -> `KeyAlreadyExists`, absent -> `KeyNotFound`).
   - Failed `set` must not mutate store state.
5. **Deletes**:
   - `delete(key)`: returns `Ok(true)` if a live key existed and was removed, `Ok(false)` if absent or already expired.
   - `delete_if_version(key, expected_version)`:
     - Empty key -> `Err(StoreError::EmptyKey)`.
     - If no live key exists -> `Err(StoreError::VersionMismatch { key, expected: expected_version, actual: None })`.
     - If live key version != `expected_version` -> `Err(StoreError::VersionMismatch { key, expected: expected_version, actual: Some(v) })`.
     - Otherwise deletes the key and returns `Ok(true)`.
6. **Ordered Prefix Scan (`scan_prefix`)**:
   - Returns all currently live entries whose key starts with `prefix`, ordered lexicographically by `key` (`String::cmp`).
   - If `limit` is `Some(n)`, returns at most `n` entries (`Some(0)` returns an empty `Vec`).
   - Must reflect uncommitted writes and deletes from active transactions accurately without duplicates.
7. **Counting & Purging**:
   - `len()` returns the count of currently live keys visible in the current view (including active transactions).
   - `is_empty()` returns `self.len() == 0`.
   - `purge_expired()`:
     - When `tx_depth() == 0`: removes all expired entries from the base store and returns the number of entries removed.
     - When `tx_depth() > 0`: removes expired entries stored in the innermost transaction layer and returns the number removed from that layer.
8. **Nested Transactions**:
   - `begin()` pushes a new transaction layer; `tx_depth()` returns the number of active nested transactions (`0` when none).
   - `commit()`:
     - If `tx_depth() == 0`, returns `Err(StoreError::NoActiveTransaction)`.
     - If `tx_depth() == 1`, merges the transaction's writes and deletes into the base store.
     - If `tx_depth() > 1`, merges the innermost transaction's writes and deletes into its parent transaction layer (not yet into the base store).
   - `rollback()`:
     - If `tx_depth() == 0`, returns `Err(StoreError::NoActiveTransaction)`.
     - Discards the innermost transaction layer completely, restoring the view to the parent transaction (or base store).
   - Visibility: reads (`get`, `scan_prefix`, `len`, `is_empty`) resolve each key from the innermost transaction outward to the base store; a delete (tombstone) in an inner layer shadows an entry in an outer layer or base store.

## Testing Requirements

Write thorough tests in `tests/store_tests.rs` covering:
- Basic `set`, `get`, overwrite version incrementing, `delete`, `len`, `is_empty`.
- Empty key rejection across `get`, `set`, `delete`, `delete_if_version`.
- TTL expiration with `ManualClock`: before expiry, exact expiry boundary (`now_ms == expires_at_ms`), `ttl_ms: Some(0)`, re-creating an expired key resets version to 1, `purge_expired`.
- Conditional writes (`only_if_absent`, `only_if_present`, `expected_version`, combined options) on absent, live, and expired keys.
- `delete_if_version` on matching version, mismatched version, absent key, and expired key.
- `scan_prefix`: empty prefix, specific prefix, ordering, `limit: Some(0)`, `limit: Some(n)`, excluding expired keys and transactionally deleted keys, including transactionally inserted/updated keys.
- Single and multi-level nested transactions (depth 2 and 3): read-your-writes, shadowing deletes, inner commit + outer rollback, inner rollback + outer commit, full commit, `commit`/`rollback` with no active transaction (`NoActiveTransaction`).
- `SystemClock` basic sanity test and `StoreError` `Display` formatting check.
