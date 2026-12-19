**要点**
- 44 个测试全过，没发现功能错误
- 只有 4 个小问题，全是 P3
- 只读文件和依赖约束都没被破坏

**结论**：实现符合 `SPEC.md`，可以合。`PYTHONPATH=src python3 -m unittest discover -s tests -v` 的结果是 `Ran 44 tests in 0.002s — OK`，0 失败、0 错误。

未闭合字符串报在开引号、非法转义报在反斜杠、`3.` 报在小数点，这三处规范没写死位置，候选的选法说得通，不算问题。

- [P3] 先整体分词，后面的词法错误会盖住前面的语法错误 — src/filter_dsl/parser.py:193-195
  `parse_expression` 先把整串 `tokenize` 完再解析。输入里同时有两处错时，比如 `x == [1] @`，报的是 `@` 的位置 9，而不是更靠前的 `[` 的位置 5。只影响一条输入里有两处错的情况。修法是让解析器按需取 token。

- [P3] 测试没断言错误的 `message`，也没从公开入口测语法错误 — tests/test_lexer.py:111-115, tests/test_parser.py:92-95, tests/test_filter.py:53-56
  规范要求两类错误都带 message，但所有用例只查 `position` 或异常类型。语法错误只通过内部的 `tokenize` 和 `parse_expression` 测，`compile_filter` 和 `evaluate` 抛 `FilterSyntaxError` 这条路没覆盖。各补一两条断言就行。

- [P3] `CompiledFilter` 把私有的 `_expr` 放进了公开构造函数 — src/filter_dsl/filter.py:14-25
  它是个 dataclass，所以 `_expr` 成了必填构造参数，还进了 `repr` 和 `eq`。`expression` 和 `_expr` 两份状态可以被构造成不一致。另外 `filter` 没复用 `matches`，又写了一遍求值调用。修法是把 `expression` 设成 `init=False` 的派生字段，或只让 `compile_filter` 构造。

- [P3] 排序比较的分支写了两遍，还有走不到的兜底 — src/filter_dsl/evaluator.py:47-67, 131
  `_compare_ordered` 对数字和字符串各写了一套一样的四路 `if`，用一张 `ScalarOp → operator.lt/le/gt/ge` 的表就能合并。第 47 行的 `return False` 和第 131 行的 `raise` 都走不到。第 131 行还把内部不变量错误报成了 `FilterEvaluationError`。
