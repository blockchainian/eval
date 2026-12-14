## Verification

- `cargo test` 通过，退出码 `0`。187 个集成测试通过，0 个失败、0 个忽略。单元测试和文档测试均为 0 个。编译无警告。

## Findings

### High

None.

### Medium

1. **小限额扫描和判空会构建完整的临时视图** (`src/store.rs:160`)
   - **Evidence**: `view` 先把前缀范围内的记录合并到一棵临时 `BTreeMap`，再收集到第二棵。`scan_prefix` 在两次收集完成后才应用 `.take(limit)`，所以限额为 `0` 或 `1` 也会遍历整个匹配范围。`len` 和 `is_empty` 同样会构建完整视图，即使没有活动事务。见 `src/store.rs:170`、`src/store.rs:180` 和 `src/store.rs:275`。
   - **Impact**: 规格第 8、9 项定义的查询结果仍然正确，但对大范围取一条记录或对非空库判空时，临时内存和处理时间仍至少随键数线性增长。

### Low

1. **测试无法发现失败写入提前清除了过期记录** (`tests/conditional.rs:38`)
   - **Evidence**: 失败前后的快照只比较点读、扫描和计数，这些查询都会隐藏过期记录。`tests/conditional.rs:417` 随后直接重写同一个键，只断言版本是 `1`。即使失败写入误删了原记录，这些断言也会通过。
   - **Impact**: 规格第 6 项要求失败写入保留状态。这组测试会漏掉一种可观察的回归：后续显式清理少删一条记录。

2. **系统时钟测试假定墙上时钟单调递增** (`tests/basics.rs:248`)
   - **Evidence**: 测试连续读取两次 `SystemClock` 并断言 `second >= first`。`src/clock.rs:19` 读取的是 `SystemTime`，系统校时可以让第二次读数变小。
   - **Impact**: 规格第 1 项允许直接读取 Unix 墙上时钟。两个读数都符合规格时，测试仍可能失败。

3. **测试辅助函数直接转发默认构造** (`tests/conditional.rs:34`)
   - **Evidence**: `opts()` 只返回 `WriteOptions::default()`，没有设置测试专用的选项。
   - **Impact**: 条件写入测试多了一层间接调用，调用处无法直接看出选项从默认值开始。

4. **私有记录派生了未使用的 `Clone`** (`src/store.rs:9`)
   - **Evidence**: 事务提交移动 `Record`，查询只克隆返回条目所需的字段。没有调用方克隆 `Record`。
   - **Impact**: 私有类型保留了未使用的整条记录克隆实现。

COUNTS: H=0 M=1 L=4