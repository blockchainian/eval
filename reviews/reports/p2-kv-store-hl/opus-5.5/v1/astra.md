`cargo test` passed without warnings: 197 passed, 0 failed, 0 ignored. The implementation covers the specified behaviors thoroughly, but conditional writes can produce inconsistent expiration metadata when the clock crosses an expiry boundary during the operation.

Full review comments:

- [P2] Use one clock snapshot for each conditional write — /tmp/review-v1/ws/p2-kv-store-hl/opus-5.5/src/store.rs:65-67
  `set_with` captures `now` for the new expiration, but `find_live` reads the clock again at `src/store.rs:176` to check the existing entry. If an existing key expires at 101 ms and the two reads return 100 and 101, an `if_absent().ttl(1)` write succeeds but receives an expiration of 101, making it immediately invisible. No single timestamp produces both that successful precondition and that expiration. Use the captured timestamp for both the live-version lookup and TTL calculation, and cover the boundary with a clock that advances between reads.

- [P3] Avoid materializing all entries for bounded queries — /tmp/review-v1/ws/p2-kv-store-hl/opus-5.5/src/layers.rs:30-33
  `find_by_prefix` builds a temporary `BTreeMap` and then a `Vec` containing every matching entry, even when no transaction is active. Consequently, `scan("", Some(0))`, `scan("", Some(1))`, and `is_empty()` all traverse and allocate storage proportional to the entire store. Provide a lazy traversal of the existing ordered map when there are no overlays, allowing limited scans and emptiness checks to stop early and counts to avoid allocating a second collection.