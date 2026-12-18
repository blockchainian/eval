## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` — 29 个测试全部通过，耗时 0.002 秒，退出码 0。

## Findings

### High
1. **深层括号嵌套会触发未处理的递归异常** (`src/filter_dsl/parser.py:79`)
   - **Evidence**: 静态检查发现，每层括号都会递归调用 `_parse_or`、`_parse_and` 和 `_parse_unary`，见第 59、66、73–80 行。按 Python 默认递归限制，400 层括号包裹的 `x == 1` 会触发 `RecursionError`。
   - **Impact**: 违反 `SPEC.md:18,29–33`。合法表达式无法编译，过深且未闭合的括号也无法返回带准确偏移量的 `FilterSyntaxError`。

### Medium
None.

### Low
1. **布尔链测试缺少必须执行第三项的情况** (`tests/test_syntax.py:125`)
   - **Evidence**: 第 128–129 行和 `tests/test_evaluation.py:114–115` 都在第二项确定结果。没有用例验证前两项均未确定结果时，第三项能改变最终结果或触发求值异常。
   - **Impact**: `SPEC.md:55–57,63–64` 要求的连续布尔运算覆盖不完整。错误跳过第三项的实现仍可能通过现有测试。

COUNTS: H=1 M=0 L=1