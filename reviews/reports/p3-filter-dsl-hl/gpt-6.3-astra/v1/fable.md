## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`:29 个测试全部通过(`Ran 29 tests in 0.002s`,`OK`),本机是 Python 3.14.7。
- 同一条命令行里我多跑了一个 `python3 --version`,除此之外没有跑别的命令,其余结论全部来自静态阅读。

## Findings

### High
None.

### Medium
None.

### Low
1. **括号嵌套过深时抛 `RecursionError`,不是过滤器错误** (`src/filter_dsl/parser.py:78`)
   - **Evidence**: `_parse_unary` 遇到 `(` 就递归调用 `_parse_or`(`parser.py:78-80`),每层括号占 3 个栈帧,深度没有上限,也没有把 `RecursionError` 转成 `FilterSyntaxError`。按默认递归上限 1000 推算,大约 330 层括号的合法表达式会让 `compile_filter` 抛出 `RecursionError`。`evaluator.py:72-76` 的 `matches` 也是同样的递归结构。这条是静态推断,没有实际运行验证。
   - **Impact**: `SPEC.md` 第 1 条要求错误都归在统一的过滤器错误基类下,而这里语法合法的输入会漏出一个不属于 `FilterError` 的异常。只有极端输入才触发,规格也没有约束嵌套深度,所以定为 Low。

2. **`FilterSyntaxError` 用两个公开名字暴露同一个偏移量** (`src/filter_dsl/errors.py:16`)
   - **Evidence**: `position` 字段(`errors.py:10-13`)之外,又加了只做 `return self.position` 的 `offset` 属性(`errors.py:16-18`)。源码里没有任何地方用到 `offset`,只有 `tests/test_api.py:53` 用了一次。
   - **Impact**: 这是纯转发的重复公开接口,属于局部的多余代码,不影响行为。

COUNTS: H=0 M=0 L=2
