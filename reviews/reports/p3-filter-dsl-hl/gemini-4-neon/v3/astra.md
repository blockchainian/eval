## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 76 项测试全部通过，耗时 0.002 秒，退出码 0。
- 已按 manifest 核对全部候选源码和测试。以下缺陷来自静态审查。

## Findings

### High

1. **未闭合字符串的错误偏移量有误** (`src/filter_dsl/lexer.py:134`)
   - **Evidence**: 第 120、134 行均返回起始引号的位置。对于 `x == "abc`，返回 5，实际输入结束位置为 9。`tests/test_lexer.py:133-143` 也固定了这个错误预期。
   - **Impact**: 违反 `SPEC.md:18` 对输入结束时错误偏移量的要求。

2. **长布尔表达式和深层嵌套会触发递归异常** (`src/filter_dsl/evaluator.py:119`)
   - **Evidence**: `parser.py:76,86` 构造左倾语法树，`evaluator.py:116-126` 递归求值。默认递归限制下，包含 2,000 个比较项的连续 `AND` 表达式会在求值时触发 `RecursionError`。`parser.py:93,103` 对连续 `NOT` 和嵌套括号也存在同类问题。
   - **Impact**: 合法表达式无法完成解析或求值，违反 `SPEC.md:16,29,54-57`。异常也脱离了规定的过滤器异常体系。

3. **超长合法整数会泄漏原生 ValueError** (`src/filter_dsl/lexer.py:160`)
   - **Evidence**: 直接调用 `int(source[start:pos])`。Python 3.11 默认限制十进制整数转换为 4,300 位，4,301 个连续数字组成的合法整数字面量会触发 `ValueError`。
   - **Impact**: `SPEC.md:26` 未限制整数位数，合法输入会解析失败，且调用方无法通过 `FilterError` 捕获异常。

### Medium

None.

### Low

1. **重复实现相同的测试辅助类** (`tests/test_evaluator.py:12`)
   - **Evidence**: `_ReadOnlyMapping` 与 `tests/test_integration.py:18-31` 的 `_ReadOnlyRecord` 实现完全相同，均封装字典并提供相同的三个 `Mapping` 方法。
   - **Impact**: 同一测试辅助逻辑需要维护两份，属于局部可避免的重复。

COUNTS: H=3 M=0 L=1