## Verification
- 在 `/tmp/blind-be2-p3-f` 跑了一次 `PYTHONPATH=src python3 -m unittest discover -s tests -v`：`Ran 55 tests in 43.204s`，`OK`，退出码 0，没有失败、错误或跳过。
- 只读清单：`manifest.json` 里 `modified_template_files` 只有 `src/filter_dsl/__init__.py`（规格要求它导出公共符号），`deleted_template_files` 为空，没有动只读文件。

## Findings

### High
None.

### Medium
None.

### Low
1. **解析器不是规格要求的递归下降** (`src/filter_dsl/parser.py:64`)
   - **Evidence**: `parse()` 在 64–101 行用 `operands` / `operators` 两个显式栈加 `_PRECEDENCE` 表做算符优先解析，模块 docstring（3–4 行）也写明用的是显式栈。只有 `_parse_comparison` / `_parse_field_ref` / `_parse_list_literal` 是按文法写的函数。
   - **Impact**: 违反 SPEC Overview 的 "must use … recursive descent parser"。静态走查各种优先级、结合性、括号和报错位置，产出的 AST 与文法一致，没发现行为差异，所以只算非行为性的规格偏差。

2. **超长整数字面量被当成语法错误拒绝** (`src/filter_dsl/parser.py:181`)
   - **Evidence**: `_convert_number` 在 181–185 行把 `int(token.value)` 的 `ValueError`（CPython 默认 4300 位上限）转成 `ParseError("integer literal has too many digits")`。同样位数但带 `.` 的字面量走 `float()`，不会报错。
   - **Impact**: SPEC 写的是 "convert to `int` if no `.` in token text"，词法上合法的整数却得到 `ParseError`。这只影响极端输入，规格没约束这个边界，也没有测试覆盖这个分支。

3. **两处 LexError 位置测试没有钉死，单引号转义没测** (`tests/test_filter_dsl.py:134`)
   - **Evidence**: `assert_lex_error` 在 111–115 行用 `assertIn(position, positions)`。`test_invalid_escape`（134–136 行）接受 3 或 4，`test_trailing_dot`（138–140 行）接受 5 或 6。转义用例（94 行）只有双引号字符串，单引号字符串里的转义没有用例。
   - **Impact**: SPEC Testing Requirements 要求坏转义和 `3.` 的 `LexError` 带 "exact `position`"，这两条测试挡不住位置偏一格的回归。其余词法、语法、求值要求都有覆盖。

COUNTS: H=0 M=0 L=3
