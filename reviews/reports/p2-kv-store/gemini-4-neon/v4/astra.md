## Verification
- 默认 `cargo test` 两次均编译失败，退出码 101，均报 100 个错误。编译器识别的 API 与当前源码不符。
- 使用独立构建缓存执行 `CARGO_TARGET_DIR=target/review-isolated cargo test`，24 个集成测试全部通过，0 个失败，无警告。默认缓存下的失败未归因于候选代码。

## Findings

### High
None.

### Medium
None.

### Low
1. **组合条件写入缺少过期键测试** (`tests/store_tests.rs:465`)
   - **Evidence**: `combined_options_follow_spec_validation_order` 只覆盖不存在和存活的键。过期键仅分别测试了单个条件。
   - **Impact**: `SPEC.md:189` 要求覆盖过期键上的组合条件，现有测试无法验证该场景下的错误优先级。

2. **事务内计数测试无法识别错误的基础层计数** (`tests/store_tests.rs:679`)
   - **Evidence**: 事务开始前有两个键，事务内删除一个、新增一个，断言仍为 `len() == 2`。其他事务测试没有在事务活跃时验证不同于基础层的计数，也没有验证事务内的 `is_empty()`。
   - **Impact**: 即使计数方法完全忽略事务层，现有测试仍能通过，无法充分验证 `SPEC.md:167-168` 的可见性要求。

3. **缺少 TTL 时间戳饱和加法测试** (`tests/store_tests.rs:851`)
   - **Evidence**: 溢出测试只验证了 `ManualClock::advance`，没有验证 `src/store.rs:86` 中计算过期时间的独立加法。
   - **Impact**: `SPEC.md:136` 要求过期时间饱和到 `u64::MAX`，现有测试无法发现该计算发生溢出的回归。

COUNTS: H=0 M=0 L=3
