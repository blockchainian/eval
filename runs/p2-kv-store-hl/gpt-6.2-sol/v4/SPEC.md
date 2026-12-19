# Specification: Transactional In-Memory KV Store with TTL (`p2-kv-store`)

## Overview

Implement a zero-dependency Rust in-memory key-value store supporting arbitrary byte values, per-key TTL expiration with deterministic time control, per-key versioning and conditional writes/deletes, ordered prefix scans, and arbitrarily nested transactions with commit and rollback.

## Runtime & Tooling

- Rust edition 2021, zero external crates (`[dependencies]` must remain empty).
- Build & test command: `cargo test`.
- Code must compile cleanly without warnings under `cargo test`.

## Behavioral Requirements

1. **Entries & Time Control**:
   - Store arbitrary byte values indexed by non-empty UTF-8 string keys. Each live entry carries its key, byte value, per-key version (unsigned 64-bit integer), and optional expiration timestamp in milliseconds (unsigned 64-bit integer).
   - Support both real system time (Unix epoch milliseconds, clamping to 0 if system time precedes the Unix epoch) and controllable time for deterministic testing (initializing, advancing with saturation on overflow, and setting timestamps directly without requiring exclusive mutable access to the store).
   - Query operations (reads, prefix scans, counts, emptiness checks, transaction depth checks, and reading/controlling the clock) must not require mutable access to the store.
2. **Error Reporting**:
   - Report errors as structured, human-readable Rust errors distinguishing:
     - Empty key
     - No active transaction
     - Version mismatch (including the key, expected version, and actual live version if present)
     - Key already exists (including the key)
     - Key not found (including the key)
3. **Reads, Writes & Key Validation**:
   - Reject an empty key (`""`) on point reads, writes, deletes, and conditional deletes.
   - Allow an empty prefix (`""`) in prefix scans to scan all currently live keys.
   - Point reads return the full entry when a live entry exists, and succeed with an absent result (not a key-not-found error) when the key is missing or expired.
   - Successful writes return the entry's updated metadata (assigned version and optional expiration timestamp). Unconditional writes with no TTL are the default write behavior.
4. **TTL & Expiration**:
   - Writing with a TTL in milliseconds sets expiration to the current timestamp plus TTL using saturating addition; writing without a TTL creates a non-expiring entry.
   - An entry is expired whenever the current timestamp is greater than or equal to its expiration timestamp. A TTL of 0 expires immediately.
   - Expired entries are invisible to reads, prefix scans, live counts, emptiness checks, deletes, conditional deletes, and conditional writes—behaving identically to absent keys.
5. **Per-Key Versioning**:
   - Creating a key when no live entry exists (including after deletion or expiration) assigns version 1.
   - Overwriting an existing live key increments its version by 1.
6. **Conditional Writes**:
   - Writes support combining an optional TTL with optional preconditions: only-if-absent, only-if-present, and expected version.
   - Preconditions are checked against the currently visible live state (expired entries count as absent) in this precedence order:
     1. Empty key -> empty-key error
     2. Only-if-absent when a live key exists -> key-already-exists error
     3. Only-if-present when no live key exists -> key-not-found error
     4. Expected version does not match the live version (or no live key exists) -> version-mismatch error
   - Failed writes must not modify store state.
7. **Deletes**:
   - Unconditional delete rejects an empty key, returns `true` if a live key existed and was removed, and returns `false` if absent or already expired.
   - Conditional delete by expected version rejects an empty key, fails with a version-mismatch error if the key is absent/expired or has a different version, and otherwise removes the key and returns `true`.
8. **Ordered Prefix Scans**:
   - Infallibly return all currently live entries whose keys start with the given prefix, ordered lexicographically by key.
   - Support an optional limit (a limit of 0 returns empty; any positive limit returns at most that many entries).
   - Accurately reflect uncommitted transactional writes and deletes with no duplicate keys.
9. **Counting & Explicit Expiration Cleanup**:
   - Provide live key count and emptiness status reflecting the currently visible view (including active transactions and excluding expired entries).
   - Provide an explicit expired-entry cleanup operation that removes expired entries at the current scope (the store itself when outside any transaction, or the active innermost transaction when inside one) and returns the number of entries removed, without exposing previously shadowed entries from outer scopes.
10. **Arbitrarily Nested Transactions**:
    - Support beginning transactions to arbitrary nesting depth, querying the current nesting depth (0 when none active), committing, and rolling back.
    - Committing or rolling back with no active transaction returns the no-active-transaction error.
    - Uncommitted writes and deletes are visible within the active transaction and any deeper nested transactions; deletes shadow entries from outer transactions or the store.
    - Committing a nested transaction makes its changes part of its enclosing parent transaction (not yet permanent in the store until the outermost transaction commits).
    - Rolling back discards only the innermost transaction's changes, restoring visibility to the enclosing transaction or store.

## Testing Requirements

Write thorough integration tests covering:
- Basic writes, reads, version increments on overwrite, deletes, live counts, and emptiness checks.
- Empty key rejection across reads, writes, deletes, and conditional deletes.
- TTL expiration under deterministic time control: before expiry, exact expiry boundary, zero TTL immediate expiry, version resetting to 1 when recreating an expired key, and explicit expired-entry cleanup.
- Conditional writes (only-if-absent, only-if-present, expected version, and combined preconditions) on absent, live, and expired keys, confirming failed writes leave state unchanged.
- Conditional delete by version on matching version, mismatched version, absent key, and expired key.
- Ordered prefix scans: empty prefix, specific prefix, lexicographical order, zero and finite limits, excluding expired and transactionally deleted keys, and including uncommitted writes without duplicates.
- Single and multi-level nested transactions (depths 2 and 3): read-your-writes, delete shadowing, inner commit + outer rollback, inner rollback + outer commit, full commit, and commit/rollback with no active transaction.
- System clock sanity check and human-readable error formatting.
