## Verification
- `cargo test`：通过，12 个集成测试全过，0 失败。
- 这次构建命中了缓存，没重新编译，所以“无警告”没法从输出确认；静态看代码没发现会触发警告的地方。

## Findings

### High
1. **事务里 `purge_expired` 清的是所有作用域，返回的数量不对** (`src/store.rs:169`)
   - **Evidence**: `purge_expired` 直接对整张扁平表 `self.entries` 做 `extract_if`，不区分条目是哪一层写的。在事务内调用时，底层 store 和外层事务写入的过期条目也会被删掉并计数。例如：底层 `put a (ttl 10)` → `begin` → `put b (ttl 10)` → 时钟前进 10 → `purge_expired()` 返回 2，按 spec 应为 1；提交后在外层再调返回 0，应为 1。候选自己的测试把这个行为固化了：`tests/store.rs:135-136` 在一个没写过任何东西的最内层事务里断言 `purge_expired() == 2`。
   - **Impact**: 违反 SPEC 第 9 条“在当前作用域清理过期条目（事务内就是最内层事务），并返回删除的数量”。可见性没受影响，因为过期条目本来就不可见，回滚也能恢复；错的是返回值。

### Medium
None.

### Low
1. **错误信息测试里有个恒真断言** (`tests/store.rs:358`)
   - **Evidence**: `check(&mismatch(Some(7)), &["k", "2", "7"])` 和 359 行用 `contains("k")` 验证 key 出现在信息里，但信息本身含 "key" 这个词，key 不输出也能过。
   - **Impact**: SPEC 第 2 条要求 version-mismatch 错误带上 key，这条断言实际没验到；实现本身是对的（`src/error.rs:32`）。

COUNTS: H=1 M=0 L=1
