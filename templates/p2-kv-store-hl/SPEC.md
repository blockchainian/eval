# Specification: Transactional In-Memory KV Store with TTL (`p2-kv-store`)

## Overview

Implement a zero-dependency Rust in-memory key-value store supporting byte values, per-key TTL expiration via an injected clock abstraction, optimistic concurrency control (per-key versioning and conditional writes/deletes), ordered prefix scans, and arbitrarily nested transactions with commit and rollback.

Design the module layout, public API, types, traits, and error model yourself so the crate is clean, ergonomic, and idiomatic Rust.

## Runtime & Tooling

- Rust edition 2021, zero external crates (`[dependencies]` must remain empty).
- Build & test command: `cargo test`
- Code must compile cleanly without warnings under `cargo test`.

## Behavioral Requirements

1. **Data Model & Clock Injection**:
   - Store arbitrary byte values indexed by non-empty UTF-8 string keys, along with per-entry metadata consisting of a per-key version (`u64`) and an optional expiration timestamp in milliseconds (`u64`).
   - Abstract time through a thread-safe (`Send + Sync`) clock trait returning the current timestamp in milliseconds (`u64`), injected into the store rather than reading system time directly.
   - Provide both a real system clock (Unix epoch milliseconds, defaulting/saturating to 0 if the system clock precedes the Unix epoch) and a controllable manual clock for deterministic tests supporting initialization, saturating advancement, and direct timestamp updates through shared (non-exclusive) references.
   - Provide read-only (shared-reference) access to the injected clock from the store.
2. **Structured Errors**:
   - Represent all store errors with a structured error type implementing clear human-readable `Display` formatting and `std::error::Error` (as well as debug/equality/cloning support appropriate for idiomatic Rust errors and tests).
   - Distinct error cases must cover:
     - Empty key
     - No active transaction
     - Version mismatch (carrying the key, the expected version, and the actual live version if one exists)
     - Key already exists (carrying the key)
     - Key not found (carrying the key)
3. **Reads, Writes & Key Validation**:
   - An empty key (`""`) must be rejected with the empty-key error on point reads, writes, deletes, and conditional deletes.
   - Prefix scanning with an empty prefix (`""`) is valid and scans all currently live keys.
   - Point reads must not require mutable access to the store; they return the full entry (key, byte value, version, optional expiration timestamp) when a live entry exists, and succeed with an absent result (rather than a key-not-found error) when the key is missing or expired.
   - Successful writes return the written entry's metadata (assigned version and optional expiration timestamp).
   - Default write options perform an unconditional write with no TTL.
4. **TTL & Expiration**:
   - Writing with a TTL in milliseconds computes the expiration timestamp via saturating addition of the current clock timestamp and the TTL. Writing without a TTL creates an entry that never expires.
   - An entry with an expiration timestamp is expired whenever the current clock timestamp is greater than or equal to its expiration timestamp.
   - In particular, a TTL of `0` expires immediately (its expiration timestamp equals the current timestamp).
   - Expired entries must be invisible to reads, prefix scans, live counts, emptiness checks, deletes, conditional deletes, and conditional write checks—an expired key behaves identically to an absent key.
5. **Per-Key Versioning**:
   - Creating a key when no live entry currently exists (including after deletion or expiration) assigns version `1`.
   - Overwriting an existing live key increments its version by 1.
6. **Conditional Writes**:
   - Writes support optional TTL plus conditional preconditions: only-if-absent, only-if-present, and expected version.
   - Preconditions are evaluated against the currently visible live state (expired entries count as absent) in this exact validation order:
     1. Empty key -> empty-key error
     2. Only-if-absent when a live key exists -> key-already-exists error
     3. Only-if-present when no live key exists -> key-not-found error
     4. Expected version mismatch -> version-mismatch error (reporting no actual version if absent/expired, or the current live version if different)
   - If both only-if-absent and only-if-present are enabled simultaneously, step 2 or step 3 rejects appropriately (existing -> key already exists; absent -> key not found).
   - Any failed write must leave store state completely unchanged.
7. **Deletes**:
   - Unconditional delete rejects an empty key, returns `true` if a live key existed and was removed, and returns `false` if the key was absent or already expired.
   - Conditional delete by expected version rejects an empty key, fails with a version-mismatch error if no live key exists (no actual version) or if the live version differs (actual live version), and otherwise removes the key and returns `true`.
8. **Ordered Prefix Scans**:
   - Must not require mutable access and cannot fail: return all currently live full entries whose keys start with the given prefix, ordered lexicographically by key.
   - Support an optional result limit (a limit of 0 returns empty; any positive limit returns at most that many entries).
   - Must accurately reflect uncommitted writes and deletes from active transactions without duplicate entries.
9. **Counting & Explicit Expiration Purging**:
   - Live key count and emptiness check must not require mutable access and reflect the currently visible view (including active transactions and excluding expired entries).
   - Explicit expired-entry purging:
     - When no transaction is active (depth 0), removes all expired entries from the base store and returns the number removed.
     - When inside a transaction (depth greater than 0), removes expired entries stored in the innermost transaction layer and returns the number removed from that layer.
10. **Arbitrarily Nested Transactions**:
    - Support beginning a transaction (pushing a new layer), inspecting the current nesting depth without mutable access (0 when none active), committing, and rolling back.
    - Committing when no transaction is active returns the no-active-transaction error; at depth `1` it merges writes and deletes into the base store; at depth `> 1` it merges the innermost layer into its parent transaction layer without modifying the base store yet.
    - Rolling back when no transaction is active returns the no-active-transaction error; otherwise it completely discards the innermost transaction layer, restoring visibility to the parent transaction or base store.
    - Reads, scans, counts, and conditional checks resolve each key from the innermost transaction outward to the base store; a delete in an inner layer shadows any entry in an outer layer or base store.

## Testing Requirements

Write thorough integration tests covering:
- Basic write, read, overwrite version incrementing, delete, live count, and emptiness checks.
- Empty key rejection across reads, writes, deletes, and conditional deletes.
- TTL expiration using the manual clock: before expiry, exact expiry boundary (current timestamp equals expiration timestamp), zero TTL immediate expiry, re-creating an expired key resets version to 1, and explicit expired-entry purging.
- Conditional writes (only-if-absent, only-if-present, expected version, and combined options) against absent, live, and expired keys.
- Conditional delete by version on matching version, mismatched version, absent key, and expired key.
- Ordered prefix scans: empty prefix, specific prefix, lexicographical ordering, limit of 0 and finite limits, excluding expired and transactionally deleted keys, and including transactionally inserted/updated keys.
- Single-level and multi-level nested transactions (depths 2 and 3): read-your-writes, delete shadowing, inner commit followed by outer rollback, inner rollback followed by outer commit, full commit, and commit/rollback with no active transaction.
- System clock sanity check and error `Display` formatting check.
