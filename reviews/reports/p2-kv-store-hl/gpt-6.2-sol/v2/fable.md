## Verification
- `cargo test`：通过，exit 0。`tests/store.rs` 14 passed / 0 failed；unit tests 和 doc-tests 各 0 个；输出里没有编译警告。

## Findings

### High
None.

### Medium
None.

### Low
1. **系统时钟的 store 上调时间控制会被静默忽略** (`src/clock.rs:25`)
   - **Evidence**: `Clock::advance` 和 `Clock::set`（`src/clock.rs:25-37`）只处理 `Manual` 分支，`System` 分支什么都不做。`KvStore::new()` 建出来的 store 调 `advance_time` / `set_time`（`src/store.rs:76-83`）既不生效也不报错，`tests/store.rs` 也没覆盖这条路径。
   - **Impact**: SPEC 第 1 条要求支持可控时间，但没规定系统时钟模式下这两个调用该怎样，属于未约束的边界。调用方误用时没有任何反馈，TTL 测试会悄悄跑在真实时间上。

2. **事务内每次扫描、计数、判空都要先把所有事务层的改动合并一遍** (`src/scopes.rs:64`)
   - **Evidence**: `Scopes::visible`（`src/scopes.rs:64-72`）每次调用都把各层事务里匹配前缀的改动全部收进一个新的 `BTreeMap`，然后才开始惰性合并。`is_empty()`（`src/store.rs:180`）和带小 `limit` 的 `scan_prefix` 只需要第一条，也要付这个开销。
   - **Impact**: 不违反 SPEC 的行为约定，结果正确。事务里改动多时，`is_empty()` 和 `scan_prefix(_, Some(1))` 的开销随改动数增长并带一次分配，而不是按需取前几条。

COUNTS: H=0 M=0 L=2
