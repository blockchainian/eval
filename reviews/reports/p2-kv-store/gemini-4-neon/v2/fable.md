## Verification
- `cargo test`：通过，退出码 0，无编译警告。`tests/store_tests.rs` 13 个测试全过，单元测试和文档测试各 0 个。

## Findings

### High
None.

### Medium
None.

### Low
1. **事务内 `len`/`is_empty`/`scan_prefix` 每次都物化整张合并视图** (`src/store.rs:306`)
   - **Evidence**: `build_merged_view` 把 base 加所有层在前缀范围内的键收集成新的 `BTreeMap`。`len()`（`src/store.rs:197`）在事务内每次调用都这样做，`is_empty()` 也跟着做。`scan_prefix`（`src/store.rs:172-177`）先合并完整个前缀范围才 `take(max_items)`，所以事务内 `limit: Some(1)` 仍然是 O(匹配键数)，而无事务路径（`src/store.rs:158-169`）是惰性的。
   - **Impact**: 不违反 `SPEC.md` 的行为约定，只是事务内读操作多了 O(n) 的分配和 O(n log n) 的时间。

2. **store.rs 里几处可以避免的重复** (`src/store.rs:157`)
   - **Evidence**: 
     - `scan_prefix`（`157-170`）和 `len`（`189-195`）各有一条无事务分支，逻辑和合并视图路径（`172-183`、`197-200`）重复；`build_merged_view` 在没有事务层时结果相同。
     - `Entry { key, value, meta }` 的构造写了三遍（`43-47`、`164-168`、`178-182`）。
     - “有事务层写墓碑，否则 `base.remove`”在 `delete`（`113-117`）和 `delete_if_version`（`140-144`）里一模一样。
     - `range(prefix.to_string()..).take_while(starts_with)` 出现三次（`160-161`、`309-310`、`316-317`）。
   - **Impact**: 纯可维护性问题，改过期或可见性规则时要同步改多处。

3. **事务和 TTL 交叉的边角场景缺测试** (`tests/store_tests.rs:214`)
   - **Evidence**: 
     - `purge_expired` 只在深度 1 测过，`key_exists_below` 遍历下层事务的循环（`src/store.rs:297-301`）没有被执行到。
     - 注释写“只作用于最内层”，但此时 base 里没有过期条目，这一点其实没验证。
     - 事务内 `len()` 的过期过滤（`src/store.rs:199`）没有用例。
     - 深度 3 只测了全部提交（`tests/store_tests.rs:691-728`），没有在深度 3 做回滚，也没有“内层提交加外层回滚”。
     - 没有“事务内条件 `set` 失败后状态不变”的断言。
   - **Impact**: `SPEC.md` 测试要求的主要类别都覆盖到了，缺的是次要边角，这些路径以后改坏了测试不会报。

COUNTS: H=0 M=0 L=3
