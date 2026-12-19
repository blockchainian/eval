## Verification
- `cargo test`：通过，13 个集成测试全过，0 失败，编译无警告。

## Findings

### High
1. **事务里 `purge_expired` 会让被覆盖的旧值重新出现** (`src/store.rs:138`)
   - **Evidence**: `src/store.rs:140` 直接用 `layer.retain(...)` 把最内层的过期写入删掉，没留墓碑。这条过期写入原本挡着外层或 base 里的同名活条目（`find_live` 在 `src/store.rs:187`、`collect_live` 在 `src/store.rs:221` 都把它当成不存在），一删外层旧值就露出来了。测试把这个行为写成了预期：`tests/store_tests.rs:196-197` 清理前 `get("shadowed")` 是 `None`、`len()` 是 1，`tests/store_tests.rs:200-203` 清理后读到 `"parent"`、`len()` 变 2。
   - **Impact**: 违反 SPEC 第 2 条“过期键等同于不存在”和第 8 条的可见性规则，一次清理不该改变可见状态。提交结果也跟着变：不清理就提交，键是不存在；清理后再提交，被覆盖的旧值永久留在 base。SPEC 第 7 条字面只说“移除最内层的过期条目”，没说要保持视图不变；按字面读这算规格没写清的边界，可降级。

### Medium
None.

### Low
1. **`len`、`is_empty` 和带 `limit` 的 `scan_prefix` 每次都物化整个合并视图** (`src/store.rs:201`)
   - **Evidence**: `len()`（`src/store.rs:129`）调 `collect_live("")` 建一棵全量 `BTreeMap` 只为取个数，`is_empty()` 也走它。`scan_prefix`（`src/store.rs:121-123`）先收集前缀下的所有条目再 `take(limit)`，`limit` 限不住工作量。
   - **Impact**: 不违反行为契约，但 `is_empty()` 和 `scan_prefix(p, Some(1))` 的开销和分配都跟键总数成正比，本可提前结束。

COUNTS: H=1 M=0 L=1
