## Verification

- `PYTHONPATH=src python3 -m unittest discover -s tests -v` 通过，76 个测试全部成功，耗时 0.003 秒。以下发现来自静态检查。

## Findings

### High

1. **未闭合字符串报错位置错误** (`src/filter_dsl/lexer.py:120`)
   - **Evidence**: 字符串扫描到输入末尾时，第 120 和 134 行都返回开引号的位置。`x == "abc` 会报告偏移量 `5`，而输入末尾的偏移量是 `9`。`tests/test_lexer.py:133` 也把开引号的位置写成了预期值。
   - **Impact**: `SPEC.md:18` 要求发生在输入末尾的错误使用输入长度作为偏移量。普通未闭合字符串和以反斜杠结尾的未闭合字符串都违反了这项约定。

2. **合法表达式会触发递归异常** (`src/filter_dsl/parser.py:93`)
   - **Evidence**: 连续 `NOT` 和嵌套括号分别在 `src/filter_dsl/parser.py:93` 和 `:103` 增加调用栈深度。长 `AND` 或 `OR` 链可以通过解析，但求值时会在 `src/filter_dsl/evaluator.py:119` 或 `:124` 沿左侧语法树递归。默认递归限制下，1,500 项由 `AND` 连接的 `x == 1` 会在检查第一项前抛出 `RecursionError`。
   - **Impact**: `SPEC.md:29`、`:55` 和 `:56` 要求支持这些表达式并按顺序短路。即使记录的第一项比较为假，长 `AND` 链也无法返回 `False`。

3. **长整数字面量抛出原生异常** (`src/filter_dsl/lexer.py:160`)
   - **Evidence**: 词法分析器扫描完数字后直接调用 `int()`。在默认的 Python 3.11+ 配置下，由 4,301 个 `1` 组成的十进制字面量会超过字符串转整数的位数限制，抛出 `ValueError`。
   - **Impact**: `SPEC.md:26` 允许一位或多位整数数字，并要求生成 `int`。这个合法字面量无法编译，异常也不属于规定的 `FilterError` 层级。

4. **公开类型标注排除了有效的记录** (`src/filter_dsl/compiled.py:11`)
   - **Evidence**: `match`、`filter`、`evaluate_filter` 和 `evaluate_expr` 都直接或间接要求 `Mapping[str, Any]`。例如，类型检查器会拒绝把 `Mapping[int, str]` 传给这些入口，但运行时可以正常处理，并将找不到的字符串字段视为缺失。
   - **Impact**: `SPEC.md:11`、`:16` 和 `:34–36` 要求公开标注准确，并允许传入任何 `Mapping`。标注给调用者加上了规格没有规定的字符串键限制。

### Medium

None.

### Low

1. **两处测试重复实现同一个映射类** (`tests/test_evaluator.py:12`)
   - **Evidence**: `_ReadOnlyMapping` 和 `tests/test_integration.py:18` 的 `_ReadOnlyRecord` 有完全相同的构造、取值、迭代和长度实现。
   - **Impact**: 两组测试用同一种映射验证 `SPEC.md:34–36`。重复实现增加了维护点，覆盖范围相同。

COUNTS: H=4 M=0 L=1