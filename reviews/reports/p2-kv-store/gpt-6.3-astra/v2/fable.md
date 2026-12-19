## Verification
- `cargo test`：通过，12 个测试全过，0 失败，无编译警告。

## Findings

### High
None.

### Medium
None.

### Low
None.

**另外**：事务内 `purge_expired` 把过期项改成删除标记而不是直接移除（`src/store.rs:173-183`）。规格字面写的是 "removes"，直接移除的话，被它盖住的外层旧值会重新露出来。返回的计数一样，现在的做法保持了“过期等于不存在”，我判断不算缺陷，所以没计入。

COUNTS: H=0 M=0 L=0
