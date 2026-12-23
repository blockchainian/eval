## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` → 退出码 0，`Ran 25 tests in 0.031s`，`OK`，25 个全过。

## Findings

### High
None.

### Medium
None.

### Low
1. **严格相等把 `int`/`float` 以外的数值类型一律判为不等** (`src/filter_dsl/evaluator.py:33`)
   - **Evidence**: `_is_number` 只认 `int`/`float`，`Decimal("1")` 或 `Fraction(1, 2)` 与字面量比较返回 `False`。
   - **Impact**: SPEC 仅排除 `bool` 与数值相等，此边界实现更窄。

2. **解析器测试没能区分 `AND` 高于 `OR` 的优先级，也没断言字面量类型** (`tests/test_filter_dsl.py:73`)
   - **Evidence**: `test_precedence` 只测 `not a == 1 and b == 2 or c == 3`，且靠 dataclass 相等比较数字字面量未检查 `int` vs `float`。
   - **Impact**: 优先级与数字类型解析回归保护不完整。

COUNTS: H=0 M=0 L=2
