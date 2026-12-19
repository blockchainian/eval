`cargo test` passed all 12 integration tests, with 0 failures and no warnings. Transactional expiration cleanup nevertheless violates the scope requirement in SPEC.md, and its integration test reinforces that behavior. COUNTS: H=1 M=0 L=0

Review comment:

- [P1] Restrict expiration cleanup to the innermost transaction — /tmp/eval-all-reviews/ws/p2-kv-store-hl/gpt-6.3-astra/astra/src/store.rs:172-175
  `purge_expired` extracts expired entries from the entire visible map, including keys inherited from outer scopes. For example, beginning an empty transaction after a base-store key expires and calling cleanup returns 1 instead of 0; committing then permanently removes that inherited entry. This violates SPEC.md §9's current-scope cleanup requirement. Restrict transactional cleanup to keys changed in the innermost scope while preserving shadowing. The assertions in `tests/store.rs:135-149` currently encode the same incorrect behavior.