**要点**
- 没发现功能问题，只有 3 条 P3 小毛病。
- `cargo test` 全过：26 passed，0 failed，退出码 0，无编译警告。

单元测试和文档测试都是 0 个，26 个全在 `tests/kv_store.rs`。`Cargo.toml` 依赖仍为空，`SPEC.md` 没动。

- [P3] 合并视图和墓碑逻辑各写了两遍 — src/store.rs:181-205
  `scan_prefix` 的事务分支和 `collect_visible_view`（379-400）是同一段"底层 + 各层事务叠加"，只差一个前缀范围。`purge_expired`（279-287）又把 `apply_delete`（364-377）的"外层有就写墓碑，否则删掉"抄了一遍。另外事务内 `scan_prefix` 先把整个前缀范围物化再套 `limit`，`is_empty` 也要建完整视图。修法：让 `collect_visible_view` 接收前缀，三处共用；`purge_expired` 直接调 `apply_delete`。

- [P3] 事务相关的几条分支没有测试 — tests/kv_store.rs:614-752
  这些分支我读下来逻辑是对的，但没有测试守着：
  - 事务内的 `is_empty`（src/store.rs:246-250），所有 `is_empty` 断言都在事务外。
  - 删除本层或父层事务里写入的键（src/store.rs:355-359、374-376），现有删除全是删底层的键。
  - 深度 3 的回滚，深度 3 只测了全提交。
  - 事务内的条件写和条件删。

  修法：在 `transactions` 模块补这几条用例。

- [P3] 读时钟有重复的透传入口 — src/store.rs:51-54
  `KvStore::now_ms` 只是转调 `self.clock.now_ms()`，而 `clock()` 已经公开。`ManualClock` 的固有 `now_ms`（src/clock.rs:50-53）和 trait 实现（74-78）也是同一件事的两个入口。修法：各留一个。

**另外** 跑测试时我把输出重定向到了工作区外的 `/tmp/review-v1-cargo-test-neon.log`，这个文件是我建的；工作区内只有 `cargo test` 自己的 `target/` 产物。
