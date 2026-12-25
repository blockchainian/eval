## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` → 退出码 0，`Ran 22 tests in 0.026s`，`OK`，22 个全过。

## Findings

### High
None.

### Medium
None.

### Low
1. **Token 的 `literal` 字段混用，靠 `cast` 绕过类型检查** (`src/filter_dsl/parser.py:69`)
   - **Evidence**: `Token.literal` 混存标量字面量与标识符拼写，且 `Token.kind`/`Comparison.operator` 为裸 `str`。
   - **Impact**: 内部类型安全缺口，运行行为正确。

COUNTS: H=0 M=0 L=1
