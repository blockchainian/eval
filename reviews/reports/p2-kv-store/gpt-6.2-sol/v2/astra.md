`cargo test` passed all 13 integration tests, with zero failures and no compiler warnings. The implementation satisfies the specified behavioral and dependency requirements; the unnecessary allocation is a non-blocking performance issue. COUNTS: H=0 M=1 L=0

Review comment:

- [P2] Avoid materializing the entire store for bounded reads — /tmp/eval-nonhl-v2/rev/p2-kv-store/gpt-6.2-sol/astra/src/store.rs:204-210
  `collect_live` builds a temporary `BTreeMap` of every matching live entry before `scan_prefix` applies its limit. Consequently, even `scan_prefix("", Some(1))` traverses the entire store and allocates O(n) auxiliary memory when no transaction is active. `len` and `is_empty` incur the same allocation at lines 128–133. Use the existing ordered base iterator directly when there are no transaction layers, applying limits lazily and counting without constructing another map.