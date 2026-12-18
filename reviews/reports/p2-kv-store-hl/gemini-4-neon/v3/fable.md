## Verification
- `cargo test`：通过，退出码 0，无编译警告。
  - 单元测试 `src/lib.rs`：8 通过，0 失败。
  - `tests/basic_ttl_and_errors.rs`：17 通过，0 失败。
  - `tests/conditional_scan_and_tx.rs`：18 通过，0 失败。
  - Doc-tests：0 个。
- `Cargo.toml` 未改动，`[dependencies]` 为空；`SPEC.md` 没有指定只读文件。

## Findings

### High
None.

### Medium
1. **事务内的可见视图实现了三遍，且每次都把全量数据物化** (`src/transaction.rs:166`)
   - **Evidence**：
     - `collect_prefix`（166-194 行）在有事务时，先把 base 里所有匹配前缀的条目和各层条目都塞进临时 `BTreeMap`，最后才 `.take(max_items)`，`limit` 起不到提前截断的作用。
     - `count_live`（205-224 行）把同样的合并循环又写了一遍，每次调用都把整个 base 复制进临时 map。
     - `has_any_live`（227-254 行）是第三套独立的可见性判断。
     - 三者各自还带一条无事务的快速路径（156-164、198-203、228-230 行）。
   - **Impact**：
     - 只要开着事务（哪怕是空事务），`scan_prefix("", Some(1))` 就从 O(limit) 变成 O(N log N) 时间加 O(N) 内存，`count()` 每次多一次 O(N) 分配。
     - SPEC 第 8、9 条要求 scan、count、is_empty 反映同一个可见视图，现在靠三份手写逻辑保持一致，改一处容易漏另两处。

### Low
1. **删除逻辑和测试有小范围重复** (`src/transaction.rs:89`)
   - **Evidence**：
     - “外层有条目就写墓碑，否则从本层移除”在 `record_delete`（89-97 行）和 `purge_expired`（129-137 行）各写一遍。
     - `src/error.rs:66-118` 的 Display 单元测试与 `tests/basic_ttl_and_errors.rs:600-647` 断言内容相同。
     - `src/clock.rs:102-115` 与 `tests/basic_ttl_and_errors.rs:579-598` 都测 `advance` 饱和。
   - **Impact**：不影响行为，属于可避免的重复，增加维护量。

2. **嵌套事务与过期交叉的边界缺少测试** (`tests/conditional_scan_and_tx.rs:598`)
   - **Evidence**：
     - `count()` 和 `is_empty()` 只在深度 1 的事务里断言过（686-692 行），`has_any_live` 的多层遮蔽分支没有被深度 2 或 3 的用例覆盖。
     - 事务内的 `scan_prefix` 只测了深度 1（598-649 行），没有“内层过期写入遮蔽外层存活键”的 scan 或 count 用例。
     - 组合前置条件只测了键不存在和存活两种状态（237-361 行），没测过期键。
   - **Impact**：SPEC 测试要求里“组合前置条件作用于过期键”这一项没覆盖；主要需求覆盖充分，静态检查这些路径的实现是正确的，只是没有回归保护。

COUNTS: H=0 M=1 L=2
