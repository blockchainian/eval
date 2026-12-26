## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` → `Ran 51 tests in 0.192s`, `OK`（0 失败、0 错误）。

## Findings

### High
None.

### Medium
None.

### Low
None.

COUNTS: H=0 M=0 L=0

三点判断过但没算缺陷：

- **显式栈**：解析器用生成器加显式栈（`src/filter_dsl/parser.py:42`），求值器也用显式栈（`src/filter_dsl/evaluator.py:23`），都不走 Python 调用栈。结构上仍是每个文法规则一个函数的递归下降，换来 30000 层嵌套不崩，所以没算多余复杂度。
- **`3.` 的报错位置**：报在数字起点（`src/filter_dsl/lexer.py:145`），不是小数点处。SPEC 没规定具体位置，没算缺陷。
- **超长整数**：超过 Python 转换上限的整数字面量报 `ParseError`（`src/filter_dsl/parser.py:197`）。SPEC 没覆盖这个情况，没算缺陷。
