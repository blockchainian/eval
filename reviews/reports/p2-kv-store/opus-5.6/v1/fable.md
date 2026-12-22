## Verification
- `cargo test`（在 `/private/tmp/opus56-reviews/p2-kv-store/code-fable` 内运行）：退出码 0，通过。
  - `tests/store_tests.rs`：48 passed; 0 failed; 0 ignored。
  - 单元测试与 doc-tests：各 0 个，均 ok。
  - 输出中没有编译警告。
- 清单核对：`src/lib.rs` 是唯一被修改的模板文件，SPEC 要求它声明模块并重导出；`Cargo.toml` 未改动，`[dependencies]` 为空；没有只读文件被改动或删除。

## Findings

### High
None.

### Medium
1. **`len`、`is_empty` 和带 `limit` 的 `scan_prefix` 每次都物化整个可见视图** (`src/store.rs:253`)
   - **Evidence**: `collect_live_entries`（`src/store.rs:253-275`）先把基础存储里所有匹配前缀的条目收集进一个新的 `BTreeMap<&str, &StoredEntry>`，再逐层合并事务层，最后才过滤过期项。三个调用方都依赖它：
     - `scan_prefix`（`src/store.rs:151-157`）在整张表建好之后才执行 `.take(limit)`，所以 `scan_prefix("", Some(1))` 甚至 `Some(0)` 的代价仍是 O(N log N) 时间加 O(N) 内存。
     - `len`（`src/store.rs:159-161`）为了取一个计数而分配 N 项的 `BTreeMap`。
     - `is_empty`（`src/store.rs:163-165`）经由 `len` 付出同样代价，无法在遇到第一个存活键时提前结束。
   - **Impact**: 不违反 SPEC 的行为契约，结果正确。但 `limit` 只限制了返回条数，没有限制工作量；在键数较多的存储上，分页式扫描和空判断的开销随总键数增长，而不是随 `limit` 增长。按层做有序归并并提前终止即可避免。

### Low
1. **事务内 `purge_expired` 把过期写入改成墓碑，而不是从层里移除** (`src/store.rs:185`)
   - **Evidence**: `tx_depth() > 0` 时，`src/store.rs:177-189` 对最内层每个过期的 `Change::Write` 执行 `*change = Change::Delete` 并计数。该键在层里仍占一项；即使它只在本事务内创建、外层根本没有同名条目，墓碑也会留下，并在 `commit` 时继续并入父层（`src/store.rs:204`）。测试 `purge_does_not_bring_back_the_outer_entry`（`tests/store_tests.rs:754`）把这一行为固定了下来。
   - **Impact**: SPEC 第 7 条写的是“removes expired entries stored in the innermost transaction layer”。返回的计数正确，清理前后的可见视图也一致，所以这是有意的、可自洽的解读，不算行为错误。偏离之处有两点：按字面实现时，清理后外层同名存活条目会重新可见，而本实现让它继续被遮蔽；清理不会缩小事务层的键数，只释放了值。SPEC 没有约束这个边界。

COUNTS: H=0 M=1 L=1
