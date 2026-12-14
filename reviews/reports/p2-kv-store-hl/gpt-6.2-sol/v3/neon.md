## Verification
- `cargo test` — **PASS** (0 compiler warnings; `src/lib.rs` unit tests: 0 passed, 0 failed; `tests/store.rs` integration tests: 16 passed, 0 failed; doc-tests: 0 passed, 0 failed).

## Findings

### High
None.

### Medium
1. **Eager full-map materialization in `View::scan` causes O(N log N) time and O(N) memory on `is_empty`, `len`, and bounded `scan_prefix`** (`src/view.rs:47-69`, `src/store.rs:97-114`)
   - **Evidence**: `View::scan` (`src/view.rs:47-69`) eagerly allocates a new `BTreeMap<&str, &Entry>` and inserts every matching live entry from `self.entries` and all transaction layers before returning `visible.into_values()`. `KvStore::scan_prefix` (`src/store.rs:102-105`), `KvStore::len` (`src/store.rs:108-110`), and `KvStore::is_empty` (`src/store.rs:112-114`) all call `self.view.scan(...)` and then apply `.take(limit)`, `.count()`, or `.next().is_none()` on the already-materialized map—even when `self.transactions` is empty and `self.entries` is already sorted and deduplicated.
   - **Impact**: On a store with $N$ live keys, `is_empty()` and bounded `scan_prefix("", Some(k))` (for small $k \ll N$) incur $O(N \log N)$ time and $O(N)$ heap allocations per call instead of terminating early ($O(1)$ for `is_empty()` with live entries and $O(\log N + k)$ for bounded scans), and `len()` allocates an $O(N)$ temporary `BTreeMap` instead of counting in $O(1)$ extra space when no transactions are active.

### Low
None.

COUNTS: H=0 M=1 L=0
