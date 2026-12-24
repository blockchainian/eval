## Verification
- `cargo test`：通过，退出码 0，编译无警告。`tests/store.rs` 33 个测试全过，单元测试和文档测试各 0 个。

## Findings

### High
None.

### Medium
None.

### Low
1. **三层嵌套只测了全提交路径** (`tests/store.rs:554`)
   - **Evidence**: 深度 3 只出现在 `full_commit_across_three_levels`，三层全部 commit。删除遮蔽、内层提交加外层回滚、内层回滚加外层提交（`tests/store.rs:500-551`）都只在深度 2 测过。
   - **Impact**: `SPEC.md` 测试要求写的是深度 2 和 3 的嵌套事务都覆盖这些场景；深度 3 的混合提交/回滚没有测试。静态检查 `src/store.rs:225-290` 没发现实现问题，只是覆盖缺口。

COUNTS: H=0 M=0 L=1
