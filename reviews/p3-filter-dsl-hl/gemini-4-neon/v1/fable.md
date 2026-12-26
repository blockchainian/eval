## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：退出码 0，`Ran 42 tests in 0.232s`，`OK`，42 个全过。

## Findings

### High
None.

### Medium
None.

### Low
1. **超长整数字面量会抛裸 `ValueError`，不在 `FilterError` 体系内** (`src/filter_dsl/lexer.py:157`)
   - **Evidence**: `_scan_number` 直接 `int(lexeme)`，超过 4300 位会抛出未捕获的 `ValueError`。
   - **Impact**: 未约束极端输入边界下泄漏非库异常。

2. **左结合性测试是空的，换成右结合也能过** (`tests/test_grammar.py:45-55`)
   - **Evidence**: 左结合测试仅断言最左操作数短路的结果，未验证 AST 形状。
   - **Impact**: 无法拦截结合方向回归。

COUNTS: H=0 M=0 L=2
