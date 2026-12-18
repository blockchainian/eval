## Verification
- 跑了 `cargo test`：通过，编译没有警告。
  - 单元测试：8 个通过，0 失败。
  - `tests/basic_ttl_and_errors.rs`：17 个通过，0 失败。
  - `tests/conditional_scan_and_tx.rs`：18 个通过，0 失败。
  - doctest：0 个。
- 清单里 `src/lib.rs` 是改过的模板文件，规格没把它定为只读。`Cargo.toml` 没改，`[dependencies]` 是空的。

## Findings

### High
None.

### Medium
None.

### Low
1. **事务视图合并逻辑重复写了三遍，`count()` 每次都复制整个 base** (`src/transaction.rs:197`)
   - **Evidence**：`collect_prefix`（`src/transaction.rs:166-194`）和 `count_live`（`src/transaction.rs:205-224`）各自把 base 和每层事务合并成 `BTreeMap<&str, Option<&Entry>>`，代码几乎一样。`has_any_live`（`src/transaction.rs:227-254`）又换了一种写法实现同一个可见性规则，而且每个键都要重新 `resolve`、重新扫一遍各层的 `contains_key`。`count_live` 在事务里每次调用都会把 base 的所有键插进一个新的 BTreeMap，耗时 O(N log N)，还要额外分配内存。
   - **Impact**：行为是对的，现有测试也都覆盖了。问题是同一条"哪一层的值可见"规则有三份实现，以后改一份就容易和另外两份对不上。事务里频繁调用 `count()` 也有不必要的开销。

COUNTS: H=0 M=0 L=1
