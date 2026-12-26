## Verification
- `cargo test`：通过，退出码 0，编译无警告；`tests/store_tests.rs` 56 个通过、0 个失败，单元测试和文档测试各 0 个。
- 我跑测试时把输出重定向到了候选目录里的一个临时文件，读完已删除，源码、测试和配置都没动。

## Findings

### High
None.

### Medium
None.

### Low
1. **事务内 `purge_expired` 把过期条目变成了删除标记，而不是从当前层移除** (`src/store.rs:135`)
   - **Evidence**：`src/store.rs:144-149` 对最内层撤销日志里的过期键执行 `self.current_view.replace(key, None)`，但该键仍留在撤销日志里。结果是清理后外层或基础存储里同名的存活条目不会重新可见，提交后还会被删掉。候选在 `tests/store_tests.rs:764`（`purge_does_not_resurrect_the_outer_entry_even_after_commit`）里把这个行为固定了下来。
   - **Impact**：`SPEC.md` 第 7 条要求“移除最内层事务层里存储的过期条目”，第 8 条要求读取“从最内层向外逐层解析”。按字面组合，条目移出该层后应解析到外层的存活条目，候选的可见结果和提交结果与此不同。`SPEC.md` 没有明确规定清理后的可见性，候选的做法是有意为之且自洽，所以只算未约束的边界歧义。

COUNTS: H=0 M=0 L=1
