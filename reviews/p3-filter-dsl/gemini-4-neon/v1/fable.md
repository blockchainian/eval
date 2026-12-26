## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`:退出码 0,`Ran 27 tests in 0.032s`,`OK`,27 个全部通过。

## Findings

### High
None.

### Medium
1. **超长整数字面量会抛出未包装的 `ValueError`** (`src/filter_dsl/parser.py:182`)
   - **Evidence**: `_parse_literal` 直接调用 `int(token.value)`，超过 Python 3.11+ 默认 4300 位限制会抛出未包装的 `ValueError` 而非 `FilterError` 子类。
   - **Impact**: 语法合法的超长数字输入泄露非库异常。

### Low
1. **`_evaluate_ordering` 里四个运算符的分发写了两遍** (`src/filter_dsl/evaluator.py:46-64`)
   - **Evidence**: 数值分支与字符串分支各写了一遍相同的 `<`/`<=`/`>`/`>=` 判断链。
   - **Impact**: 局部可避免重复，不影响行为。

COUNTS: H=0 M=1 L=1
