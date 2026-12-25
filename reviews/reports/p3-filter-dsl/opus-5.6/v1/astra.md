## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 65 个测试全部通过，耗时 0.431 秒，退出码 0。

## Findings

### High
1. **合法的长整数被拒绝** (`src/filter_dsl/parser.py:182-186`)
   - **Evidence**: `_convert_number` 直接调用 `int(token.value)` 并将位数超限触发的 `ValueError` 转为 `ParseError`。
   - **Impact**: 超过 4300 位的合法整数无法解析。

### Medium
None.

### Low
1. **测试访问联合类型属性前未收窄类型** (`tests/test_filter_dsl.py:280`)
   - **Evidence**: `expr.value.value` 未先收窄联合类型 `Expr`。
   - **Impact**: 静态类型检查缺口，运行正常。

COUNTS: H=1 M=0 L=1
