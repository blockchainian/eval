## Verification
- 在 `/tmp/opus-blind/c07` 里跑了 `cargo test`，全部通过，没有编译警告。
  - 结果：lib 单元测试 0 个；`basics` 41 个通过；`conditional` 39 个通过；`scan` 28 个通过；`transactions` 46 个通过；`ttl` 33 个通过；doc-tests 0 个。
  - 合计 187 个通过，0 失败，0 忽略。
- `Cargo.toml` 的 `[dependencies]` 是空的，Edition 是 2021，manifest 显示它没被改过。
- 候选只改了一个模板文件 `src/lib.rs`，这个文件 SPEC 要求候选去实现，不是只读文件。

## Findings

### High
None.

### Medium
None.

### Low
1. **每次查询都把整个合并视图拼出来，`limit` 和 `is_empty` 都不能提前结束** (`src/store.rs:275`)
   - **Evidence**：`view()`（`src/store.rs:275-289`）每次调用都会新建一个 `BTreeMap`，里面装下 base 和每一层事务里所有符合前缀的 key，过期的也算在内。
     - `scan_prefix`（`src/store.rs:160-168`）在合并视图完全建好之后才调用 `.take(limit)`。所以 `scan_prefix("", Some(1))` 也要分配并排序整个 store。
     - `len()`（`src/store.rs:171-177`）对整个 key 空间也这样做一遍。
     - `is_empty()`（`src/store.rs:180-182`）是靠 `len() == 0` 实现的，不会在碰到第一个存活条目时就返回。
   - **Impact**：行为没有错，SPEC 的语义都满足。问题只在开销：limit 很小的扫描、以及 `is_empty` 这种检查，每次都要花 O(n log n) 时间和 O(n) 额外内存，而不是只处理 O(limit) 或几个条目。这是一个局部的性能问题。

COUNTS: H=0 M=0 L=1
