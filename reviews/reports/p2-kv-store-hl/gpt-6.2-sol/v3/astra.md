`cargo test` passed all 16 integration tests with no failures or warnings; there were no unit or doc tests. The implementation satisfies the specified behavioral requirements, with one non-blocking performance issue. COUNTS: H=0 M=1 L=0

Review comment:

- [P2] Avoid materializing every live entry for bounded queries — src/view.rs:47-53
  `View::scan` constructs a complete temporary `BTreeMap` before returning an iterator, even when no transaction is active. Consequently, `is_empty()` and `scan_prefix("", Some(1))` perform O(n log n) work and allocate O(n) temporary storage even when the first entry is live. `len()` also unnecessarily rebuilds the ordered map. Use a lazy filtered range for the nontransactional case and consider lazily merging transactional ranges so bounded queries can stop early.
