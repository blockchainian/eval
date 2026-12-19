Writes can return inconsistent version and expiration metadata when they cross a TTL boundary. `cargo test` exited 0: 197 passed, 0 failed, 0 ignored, 0 measured, and 0 filtered out; no warnings were reported.

Full review comments:

- [P2] Use one clock reading for write visibility and TTL — /tmp/review-v1/ws/p2-kv-store-hl/opus-5.5/src/store.rs:65-67
  `set_with` samples the clock for the new TTL, then `find_live` samples it again for versioning and preconditions. If a key expires at 101 ms and a 1 ms TTL write reads 100 ms and then 101 ms, it returns version 1 with an expiration of 101 ms. At 100 ms the write should increment the existing version; at 101 ms the new expiration should be 102 ms. Use the same timestamp for both decisions ([SPEC.md:31–40](SPEC.md#L31-L40)).

- [P2] Avoid materializing all matching keys for short queries — /tmp/review-v1/ws/p2-kv-store-hl/opus-5.5/src/layers.rs:30-41
  `find_by_prefix` builds a temporary map and vector before `scan` applies its limit (`src/store.rs:115–120`), so even `scan("", Some(0))` walks and allocates space proportional to the whole store. `is_empty` likewise materializes and counts the full view instead of stopping at the first live key (`src/store.rs:125–137`). Return immediately for a zero limit and let callers stop traversal once they have enough live entries. With no transaction, the existing ordered base range can be streamed directly.