## Verification
- `cargo test`：通过，exit 0，无编译警告。`tests/store_tests.rs` 50 passed / 0 failed；unit tests 和 doc-tests 各 0 个。

## Findings

### High
None.

### Medium
None.

### Low
1. **事务内 `purge_expired` 把过期项改成墓碑，而不是移除** (`src/store.rs:128`)
   - **Evidence**: `src/store.rs:131-139` 对最内层过期记录执行 `*slot = None`，条目仍留在层里。base 有存活的 `k`，事务内 `set k`（带 TTL）过期后 purge，`get("k")` 仍是 `None`，commit 后 base 的 `k` 被删。`tests/store_tests.rs:296-309` 把这个行为固定成了预期。
   - **Impact**: SPEC §7 写的是 "removes expired entries stored in the innermost transaction layer"。按字面移除的话，purge 后外层的存活值会重新可见，两种读法结果不同。返回的计数没问题，SPEC 也没明说被遮蔽的外层值该怎样，所以只算边界歧义。

2. **`len` / `is_empty` / `scan_prefix` 每次都物化整个合并视图，`limit` 不减少工作量** (`src/store.rs:205`)
   - **Evidence**: `collect_live`（`src/store.rs:206-217`）先建一个 `BTreeMap<&str, Option<&Record>>`，再 collect 成第二个 `BTreeMap`。`scan_prefix`（`:108-110`）在这之后才 `take(limit)`，`Some(0)` 也会遍历全部匹配键。`len()`（`:116`）和 `is_empty()` 为了取一个数也要建两次全量 map。`with_prefix`（`:272`）每次调用还多复制一次前缀字符串。
   - **Impact**: 不违反行为契约，只是多余的分配和遍历。第二次 collect 可以改成直接返回迭代器。

3. **组合条件写缺少过期键用例** (`tests/store_tests.rs:398`)
   - **Evidence**: `combined_options_follow_validation_order`（`:398-448`）只用了 `"live"` 和 `"absent"` 两种状态。`"expired"` 只在单选项的表驱动测试里出现（`:366`、`:369`、`:373`）。
   - **Impact**: SPEC 的测试要求是 combined options 也要覆盖 absent、live、expired 三种状态，这里少了 expired。实现走的是同一个 `find_live`，行为本身没问题。

COUNTS: H=0 M=0 L=3
