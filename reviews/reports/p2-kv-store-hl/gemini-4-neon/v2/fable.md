## Verification
- `cargo test`：通过，退出码 0，无编译警告。`tests/kv_store.rs` 12 个测试全过，单元测试和文档测试都是 0 个。
- 我把输出重定向到了 `target/review_cargo_test.log`，这个文件在被忽略的构建目录里，没删。

## Findings

### High
None.

### Medium
None.

### Low
1. **事务合并视图的逻辑写了两遍** (`src/store.rs:167`)
   - **Evidence**: `scan_prefix` 在 167-184 行把 base 和各层事务叠成 `BTreeMap`，`effective_entries` 在 318-339 行用 `HashMap` 又写了一遍同样的循环。`scan_prefix`、`len`、`is_empty` 还各带一份“无事务”快路径（158-165、198-203、216-217），而通用路径在事务栈为空时结果一样。过期过滤 `!entry.is_expired(now_ms)` 重复了 5 处。
   - **Impact**: 不违反 `SPEC.md` 的行为要求，属于局部可避免的重复。可见性规则以后要改就得同步改两份合并循环和三个分支，一个共享的“可见条目”迭代器就能覆盖。顺带的代价是事务内 `len`/`is_empty` 每次都建一张全量 `HashMap`，带 `limit` 的事务内扫描也要先把整个前缀物化。

2. **事务内的几条分支没有测试覆盖** (`tests/kv_store.rs:536`)
   - **Evidence**: 下面几条路径没有任何测试走到。
     - `is_empty` 的事务分支（`src/store.rs:220-224`）：测试只在无事务时调用 `is_empty`。
     - `has_outer_entry` 的外层事务循环（`src/store.rs:370-374`）：`purge_expired` 只在深度 1 测过，`outer_layers` 始终为空。
     - 事务内的 `delete_if_version` 和带前置条件的 `put_with_options`。
     - 内层事务删除外层事务写入的键：现有测试删的都是 base 里的键。
   - **Impact**: `SPEC.md` 第 9 条要求判空反映活动事务，第 10 条要求删除遮蔽外层事务的条目，清理不得暴露外层被遮蔽的条目。静态检查下这些实现是对的，主要需求也有覆盖，只是这几条分支缺回归保护。

COUNTS: H=0 M=0 L=2
