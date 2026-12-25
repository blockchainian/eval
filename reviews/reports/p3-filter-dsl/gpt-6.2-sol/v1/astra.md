## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 25 项全部通过，0 失败，0 错误，耗时 0.019 秒，退出码 0。

## Findings

### High
None.

### Medium
None.

### Low
1. **优先级测试未区分 AND 和 OR 的优先级** (`tests/test_filter_dsl.py:73`)
   - **Evidence**: 混合运算测试只覆盖 `NOT a == 1 AND b == 2 OR c == 3`，即使实现把 `AND` 和 `OR` 设为同级左结合仍会通过。
   - **Impact**: `SPEC.md:216` 要求验证 `AND` 优先于 `OR`，缺少 `a == 1 OR b == 2 AND c == 3` 用例。

2. **数字字面量测试未严格验证 Python 类型** (`tests/test_filter_dsl.py:105`)
   - **Evidence**: 使用 `assertEqual` 比较 AST，Python 中 `1 == 1.0`，未直接检查 `1.0` 解析后的类型为 `float`。
   - **Impact**: `SPEC.md:158` 要求带小数点的数字解析为 `float`。

COUNTS: H=0 M=0 L=2
