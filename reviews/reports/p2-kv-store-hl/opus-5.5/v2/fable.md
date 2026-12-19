**要点**
- 测试全过，没发现高、中级问题。
- 只有两个低级问题，可以不改。

## Verification
- `cargo test`：通过。46 个集成测试全过，0 失败，0 忽略；单元测试和 doc-test 各 0 个；输出里没有编译警告。

## Findings

### High
None.

### Medium
None.

### Low
1. **[P3] `limit` 和 `is_empty` 都要先建出完整的合并视图** (`src/store.rs:107`)
   - **Evidence**: `scan_prefix` 先把 base 和每层事务里所有匹配前缀的键收进一个新的 `BTreeMap`（`src/store.rs:109-115`），最后才 `take(limit)`（`src/store.rs:120`）。`len()` 直接调 `scan_prefix("", None).len()`（`src/store.rs:125`），`is_empty()` 再调 `len() == 0`（`src/store.rs:129`）。
   - **Impact**: `scan_prefix(p, Some(1))` 和 `is_empty()` 的开销跟匹配键总数成正比，还要分配一整棵临时树，`limit` 限不住工作量。不违反 `SPEC.md` 的行为要求，只是性能问题。

2. **[P3] TTL 和事务、limit 交叉的场景没测到** (`tests/kv_store/ttl.rs:127`)
   - **Evidence**: 有两处缺口，实现读下来都是对的，只是没有测试守着。
     - 事务层里的条目过期后盖住外层还活着的同名键：`ttl.rs:113-154` 的三个事务用例都是先 `purge_expired()` 再断言，`transactions.rs` 完全没用 TTL，所以清理前的 `get`、`scan_prefix`、`len` 没被验证。
     - 过期过滤要先于 `limit`：`tests/kv_store/scan.rs:57` 里过期的 `user:3` 排在最后，`Some(1)` 无论先过滤还是先截断都返回 `user:1`。
   - **Impact**: `SPEC.md` 第 4 条“过期条目等同不存在”和第 8 条“limit 返回的是存活条目”在这两个组合上缺回归保护。主要测试类别都已覆盖，所以只算小缺口。

COUNTS: H=0 M=0 L=2
