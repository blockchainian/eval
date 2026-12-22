## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -p "test_*.py"` — `Ran 51 tests in 0.002s`，`OK`，退出码 0。以下边界问题来自静态审查，未另跑用例。

## Findings

### High
1. **长布尔链和深层嵌套会耗尽递归栈** (`src/filter_dsl/evaluator.py:64`)
   - **Evidence**: `src/filter_dsl/parser.py:46-58` 用循环把连续的 `AND` 或 `OR` 构造成左深树。`src/filter_dsl/evaluator.py:61-66` 递归求左侧的值。用 `OR` 连接 2,000 个 `x == 1` 时，编译能完成，但在默认递归上限为 1,000 的 CPython 中，求值还没到第一个比较就会抛出 `RecursionError`。`src/filter_dsl/parser.py:60-68` 也会为每个 `NOT` 或嵌套括号增加递归深度。
   - **Impact**: 对 `{"x": 1}`，该表达式应在首项命中后返回 `True`。深层嵌套还会让合法表达式解析失败，或让缺少右括号的输入在报出带位置的 `ParseError` 前就中断。
2. **合法的长整数会触发未处理的 ValueError** (`src/filter_dsl/parser.py:111`)
   - **Evidence**: `src/filter_dsl/lexer.py:163-182` 接受任意长度的数字串。解析器直接调用 `int(token.value)`。在 CPython 3.11 默认的 4,300 位十进制转换限制下，`x == ` 后接 4,301 个 `9` 会抛出 `ValueError`。列表元素也走同一转换路径。
   - **Impact**: 规格要求无小数点的数字解析为 `int`，没有位数限制。这类合法输入无法通过 `parse` 或 `compile_filter`，异常也无法由 `FilterError` 捕获。

### Medium
None.

### Low
1. **字段查找测试只覆盖了普通字典** (`tests/test_filter_dsl.py:376-409`)
   - **Evidence**: `tests/test_filter_dsl.py:365-373` 的求值辅助方法只标注了 `dict`，顶层记录和嵌套映射的用例也都使用普通字典。
   - **Impact**: 规格要求路径每一级都支持 `Mapping`。如果实现改成只认 `dict`，现有测试仍会通过，无法发现 `collections.UserDict` 等映射被当成缺失字段的回归。

COUNTS: H=2 M=0 L=1
