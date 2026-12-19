**要点**

- 实现符合规范，没发现功能问题。
- 测试 27 个全过。
- 只有两条 P3 小问题，可合并。

**验证**：`PYTHONPATH=src python3 -m unittest discover -s tests -v` 输出 `Ran 27 tests in 0.002s`、`OK`，27 通过、0 失败。`SPEC.md`、`pyproject.toml`、`tests/__init__.py` 没被改动。下面两条是读代码得出的，没有另外跑命令验证。

- [P3] 两个测试验证不了它们声称的性质 — tests/test_syntax.py:93-103, tests/test_evaluation.py:210-215
  - **左结合**：`test_boolean_chains_match_explicit_left_grouping` 比较 `a op b op c` 和 `(a op b) op c` 的求值结果。AND/OR 的真值本来就满足结合律，解析器写成右结合也能过，所以规范要求的左结合测试实际没覆盖到。改法是对 `filter_dsl.parser.parse` 的结果断言树形，比如 `parse("a==1 and b==1 and c==1").left` 是 `Boolean`。
  - **不可变**：`test_compiled_filter_is_immutable` 给 `matches` 这个方法名赋值。任何带 `slots` 的类不加 `frozen` 也会抛 `AttributeError`，所以它没验证到 `frozen`。改成对 `_expression` 赋值并断言抛错。

- [P3] 没被用到的多余代码 — src/filter_dsl/errors.py:23-25, src/filter_dsl/lexer.py:64-69
  - **`position` 别名**：`FilterSyntaxError.position` 只是 `offset` 的别名，源码和测试都没用到，同一个数据有两个公开名字。删掉。
  - **`Decimal` 兜底**：`_read_number` 里的兜底分支只在整数字面量超过 4300 位时才走到，规范没要求，也没有测试。删掉，连同 `decimal` 的导入，直接 `int(digits)`。
