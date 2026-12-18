## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` 通过。135 个测试全部成功，耗时 0.003 秒，退出码 0。
- 以下问题来自静态审查，未运行额外探针。

## Findings

### High

1. **长表达式会触发递归溢出** (`src/filter_dsl/evaluator.py:27`)
   - **Evidence**: `parser.py:61,68` 将连续的 `AND` 和 `OR` 构造成左倾语法树，`evaluator.py:25–29` 再逐层递归求值。默认递归限制下，包含 2,000 个连续 `AND` 条件的合法表达式会在判断第一个条件前触发 `RecursionError`。`parser.py:74,82` 对连续 `NOT` 和嵌套括号也存在同类问题。
   - **Impact**: 违反规格第 3、9 条。合法表达式无法正常解析或求值，即使第一个条件已经足以决定结果，也无法完成短路判断。

2. **超长整数字面量泄漏 `ValueError`** (`src/filter_dsl/lexer.py:167`)
   - **Evidence**: 词法分析器接受任意长度的连续数字，随后直接调用 `int(text)`。Python 3.11 默认限制十进制整数转换为 4,300 位，因此包含 4,301 个连续 `9` 的整数字面量会触发未处理的 `ValueError`。
   - **Impact**: 违反规格第 1、2 条。符合数字语法的输入无法编译，异常也不属于规定的 `FilterError` 层次。

3. **相等比较可能返回非布尔值** (`src/filter_dsl/evaluator.py:70`)
   - **Evidence**: `_equals` 直接返回 `left == right`。Python 允许对象的 `__eq__` 返回非布尔值，例如返回整数 `1`。这类字段会让 `evaluate("x == 1", record)` 和 `CompiledFilter.matches()` 返回整数。第 27、29 行的 `and` 和 `or` 也会保留原始操作数。
   - **Impact**: 违反公开接口的 `bool` 返回契约。接受 `Mapping[str, object]` 的接口无法保证返回布尔值。

### Medium

None.

### Low

1. **测试用例的类型声明过宽** (`tests/test_parser.py:36`)
   - **Evidence**: `cases` 将第二项声明为 `object`，第 49 行直接将其传给 `Comparison`，而 `nodes.py:32` 要求 `Scalar | tuple[Scalar, ...]`。
   - **Impact**: 当前测试数据有效，但静态类型检查无法确认参数符合构造函数要求，也无法及时发现误加入的非标量测试数据。

COUNTS: H=3 M=0 L=1