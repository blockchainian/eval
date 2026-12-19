`cargo test` passed without warnings: 12 integration tests passed, 0 failed, with 0 unit tests and 0 doc-tests. No functional or hard-constraint violations were identified; the findings concern transactional query performance and minor coverage gaps. COUNTS: H=0 M=1 L=2

Full review comments:

- [P2] Avoid materializing the entire transactional view for small queries — /tmp/eval-all-reviews/ws/p2-kv-store-hl/gemini-4-neon/astra/src/store.rs:167-171
  With even an empty transaction active, `scan_prefix("", Some(1))` inserts every base entry into a temporary `BTreeMap` before applying the limit. Similarly, `is_empty()` constructs a full `HashMap` through `effective_entries()` at lines 318–338 before checking for one live entry. This turns otherwise short-circuiting queries into O(n log n) and O(n) operations respectively, both requiring O(n) auxiliary memory. A shared lazy traversal of the ordered layers could preserve shadowing while stopping as soon as enough live entries are found, and remove the duplicated overlay logic.

- [P3] Verify failed conditional writes preserve expiration metadata — /tmp/eval-all-reviews/ws/p2-kv-store-hl/gemini-4-neon/astra/tests/kv_store.rs:352-353
  The failed-write assertions check the live key's value and version but omit its existing expiration timestamp, which the next successful write immediately replaces. A regression that clears or changes the TTL on a rejected write would therefore pass. Compare the complete entry before and after rejection, and include a combined-precondition case on an expired key to cover the remaining conditional-write testing requirement in `SPEC.md`.

- [P3] Test expiration cleanup with expired entries in outer scopes — /tmp/eval-all-reviews/ws/p2-kv-store-hl/gemini-4-neon/astra/tests/kv_store.rs:200-206
  The cleanup test purges the expired base entry before beginning a transaction, so it cannot detect an implementation that incorrectly purges expired entries from every scope. Add a nested scenario with expired entries in the base, parent, and innermost transaction, then verify each purge removes only its own scope's entries. This directly exercises the scope isolation required by `SPEC.md` §9.