Common queries unnecessarily rebuild the visible map, and the conditional-write tests do not fully verify that rejected writes preserve state. `cargo test` failed before running any tests: opening `target/debug/.cargo-lock` returned `Operation not permitted (os error 1)`.

Full review comments:

- [P2] Avoid rebuilding the visible map for limited queries — /tmp/review-v1/ws/p2-kv-store-hl/gpt-6.2-sol/src/store.rs:215-218
  `collect_visible` builds a temporary `BTreeMap` of every live match before `scan_prefix` applies its limit. Even without a transaction, a scan limited to one result visits and allocates tree space for every match, and `len` and `is_empty` rebuild the entire live map. Use the existing ordered range directly when no transaction is active so limited scans and emptiness checks can stop early and counts can avoid allocating a second tree.

- [P3] Verify failed writes preserve expired entries — /tmp/review-v1/ws/p2-kv-store-hl/gpt-6.2-sol/tests/entries.rs:197-198
  The expired-key branch only checks `get` and `len` after the rejected writes. Both checks would still pass if a rejected write silently removed the expired entry, changing what a subsequent `cleanup_expired` reports. Add a cleanup-count assertion after each rejection in an isolated case to verify the unchanged-state requirement in [SPEC.md:69](SPEC.md#L69).