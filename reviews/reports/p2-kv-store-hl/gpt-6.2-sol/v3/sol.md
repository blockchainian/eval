## Verification

- `cargo test` 通过，退出码为 0。16 项集成测试全部通过，单元测试和文档测试各 0 项，无失败、忽略或编译警告。

## Findings

### High

None.

### Medium

1. **限量扫描和判空仍会构建完整结果** (`src/view.rs:47`)
   - **Evidence**: `View::scan` 先遍历所有匹配项，把可见条目放进临时 `BTreeMap`，再返回迭代器。`scan_prefix` 到 `src/store.rs:104` 才应用上限，`is_empty` 到 `src/store.rs:113` 才取首项。`len` 在 `src/store.rs:109` 也会先构建同一张临时表。
   - **Impact**: 即使只取一个结果或判断非空，也要处理全部匹配项。键较多时，临时表的内存开销随匹配键数增长，即使没有事务也是如此。

2. **事务内清理保留了无需遮蔽的键** (`src/view.rs:71`)
   - **Evidence**: `cleanup` 把每个过期写入都转为 `Change::Delete`，即使外层从未有过该键。底层存储为空时，在事务内写入一批不同的 TTL 键并清理，事务仍为每个过期键保留一条删除记录。
   - **Impact**: 长事务可以在每次清理后都没有活跃键，却持续积累键字符串和删除记录，直到提交或回滚才释放这些记录。

### Low

None.

COUNTS: H=0 M=2 L=0