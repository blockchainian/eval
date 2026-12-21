## Verification
- `cargo test`：通过，退出码 0。`tests/store.rs` 11 个测试全部通过，0 失败，0 忽略；单元测试和文档测试各 0 个；输出里没有编译警告。

## Findings

### High
None.

### Medium
None.

### Low
1. **事务内清理和错误文案有两处小的测试缺口** (`tests/store.rs:106`)
   - **Evidence**: `purge_shadows_outer_values_until_rollback_or_commit`（`tests/store.rs:106-130`）只在最内层事务放了一条过期覆盖项，没有断言外层事务或底层存储里的过期条目不被清掉、也不计入返回值，`src/store.rs:171-179` 的“只清当前作用域”这一半没人守。`describe_errors_with_context`（`tests/store.rs:324-330`）只测了 `actual: Some(34)`，`src/error.rs:31` 的 `actual: None` 分支（"key is absent"）没被执行过。
   - **Impact**: 对应 `SPEC.md` 第 9 条“在当前作用域清理并返回清理数量”和测试要求里的“可读错误格式”。实现经静态检查是对的，主要需求都有覆盖，只是这两个分支以后改坏了测试不会报。

COUNTS: H=0 M=0 L=1
