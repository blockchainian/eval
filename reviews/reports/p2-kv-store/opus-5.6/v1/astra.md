## Verification
- `cargo test` 通过，退出码为 0，无警告。集成测试 48 个通过，0 个失败，0 个忽略。单元测试和文档测试各 0 个。

## Findings

### High
None.

### Medium
1. **限量扫描和计数都会构建完整的临时索引** (`src/store.rs:152`)
   - **Evidence**: `src/store.rs:152-156` 在 `collect_live_entries` 返回后才调用 `take`。`src/store.rs:253-274` 先把基表中所有匹配的键和值的引用收集到新 `BTreeMap`，再合并各层事务并过滤过期项。`len` 和 `is_empty` 也走这条路径，见 `src/store.rs:159-164`。
   - **Impact**: 即使没有事务且全部键都有效，`scan_prefix("", Some(1))` 和 `Some(0)` 也会遍历全部 n 个键，占用 O(n) 额外空间。大表上只取首条或判断是否为空，每次都要分配并释放整张临时索引。结果符合 `SPEC.md:162-168`，但开销随全表规模增长。

### Low
1. **过期键缺少组合写入条件测试** (`tests/store_tests.rs:272`)
   - **Evidence**: `tests/store_tests.rs:272-287` 对过期键每次只设置一个条件。`tests/store_tests.rs:308-349` 的组合条件只用于存活键和从未写入的键。
   - **Impact**: `SPEC.md:189` 要求组合条件也覆盖过期键。现有测试无法发现仅在过期键上同时指定 `only_if_present` 和 `expected_version` 时，错误地优先返回 `VersionMismatch` 而非 `KeyNotFound` 的回归。

COUNTS: H=0 M=1 L=1
