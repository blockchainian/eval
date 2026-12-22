## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -p "test_*.py"` 退出码为 0。输出为 `Ran 54 tests in 0.017s` 和 `OK`，54 个测试全部通过。以下结论来自静态审查，未运行额外用例。

## Findings

### High
1. **合法长整数被判为语法错误** (`src/filter_dsl/lexer.py:136-140`)
   - **Evidence**: 词法分析器直接调用 `int(text)`，把 Python 十进制转换位数限制触发的 `ValueError` 转成了 `FilterSyntaxError`。`tests/test_syntax.py:88` 还要求 `x == ` 后接 5000 个 9 时在偏移 5 报错。
   - **Impact**: `SPEC.md:26` 允许一位或多位数字组成整数，没有位数上限。按 Python 3.11 默认限制，上述表达式无法编译，即使记录中 `x` 的值正是 `10**5000 - 1`。

2. **连续否定和深层括号会耗尽递归栈** (`src/filter_dsl/parser.py:76-89`)
   - **Evidence**: 每个 `NOT` 都递归调用一次 `_parse_negation`。每层括号又从 `_parse_disjunction` 走到 `_parse_primary`，增加四层调用。按 Python 默认递归限制，连续 2000 个 `NOT` 后接 `x == 1`，或用 500 层括号包住该比较，都会在解析时抛出 `RecursionError`。
   - **Impact**: 按 `SPEC.md:29-33`，两种合法表达式都应与原比较结果一致。若只输入 500 个左括号，也会在到达末尾前崩溃，无法按 `SPEC.md:17-18` 返回偏移为 500 的 `FilterSyntaxError`。

### Medium
None.

### Low
1. **链式短路测试没有区分第二项和第三项的求值顺序** (`tests/test_syntax.py:116-123`)
   - **Evidence**: 三项同运算符用例都在首项短路。长 `OR` 链的中间项完全相同。`tests/test_evaluation.py:195-202` 只验证了两个操作数。
   - **Impact**: `SPEC.md:55-57,63-64` 要求验证从左到右的短路行为。如果实现保留首项位置却交换后两项，现有测试仍会通过。例如当 `a=1`、`b=0`、`bad=None` 时，`a == 1 AND b == 1 AND bad < 1` 应在第二项返回假，`b == 1 OR a == 1 OR bad < 1` 应在第二项返回真，两者都应跳过末项。

COUNTS: H=2 M=0 L=1
