## Verification
- `cargo test` 通过，退出码 0，无编译警告。单元测试 8 项、集成测试 35 项全部通过，文档测试 0 项。
- Rust 2021、零外部依赖符合要求。清单未显示违规修改。

## Findings

### High
None.

### Medium
1. **事务内有限扫描仍构建完整结果集** (`src/transaction.rs:166-194`)
   - **Evidence**: 只要存在事务，`collect_prefix` 就把所有匹配的基础数据和事务记录插入临时 `BTreeMap`，完成合并后才执行 `.take(max_items)`。即使事务为空、限制为 1，也会遍历全部匹配键。
   - **Impact**: 对包含 N 个不同匹配键的基础数据，读取首条有效记录也可能需要 O(N log N) 时间和 O(N) 额外空间。大规模数据下，有限扫描的性能明显下降。

### Low
1. **事务可见性和删除逻辑重复** (`src/transaction.rs:89-97`)
   - **Evidence**: `record_delete` 和 `purge_expired` 第 128–138 行重复判断外层记录并选择写入删除标记或移除当前记录。`collect_prefix` 第 175–186 行与 `count_live` 第 210–218 行也重复实现事务层合并。
   - **Impact**: 同一套遮蔽规则需要在多处维护，增加扫描、计数和清理行为出现分歧的风险。

2. **缺少过期键的组合写入条件测试** (`tests/conditional_scan_and_tx.rs:237-420`)
   - **Evidence**: 组合条件优先级测试覆盖不存在和存活的键。过期键只分别测试了单个前置条件，续租测试也在确认过期后结束。
   - **Impact**: 未完整覆盖规格明确要求的过期键组合条件及失败后状态不变，例如同时指定 `only_if_present` 和 `expected_version` 时应优先返回 `KeyNotFound`。

3. **系统时钟测试假定时间单调递增** (`src/clock.rs:79-83`)
   - **Evidence**: 此处及 `tests/basic_ttl_and_errors.rs:560-564` 均断言 `second >= first`，而实现使用允许回拨的 `SystemTime`。这两组断言也无法识别把秒误当毫秒的实现。
   - **Impact**: 系统校时时可能误报失败，同时未有效验证规格要求的 Unix 毫秒时间戳。

COUNTS: H=0 M=1 L=3