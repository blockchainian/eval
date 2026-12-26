## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：通过，`Ran 25 tests in 0.012s`，`OK`，无失败、无报错。

## Findings

### High
None.

### Medium
None.

### Low
1. **`evaluate` 对未知布尔运算符不报错，静默给出结果** (`src/filter_dsl/evaluator.py:76`)
   - **Evidence**: 第 76–83 行只判断 `parent.operator == "AND"` 和 `== "OR"`，其他值直接沿用左操作数的结果；`UnaryExpr` 完全不看 `operator`，一律取反。手工构造的 `BinaryExpr("and", left, right)` 或 `BinaryExpr("XOR", ...)` 会直接返回 `left` 的结果，右操作数不求值。同文件第 62 行对未知比较运算符却会抛 `EvalError`，两处处理不一致。
   - **Impact**: `SPEC.md` 只定义了 `"NOT"`、`"AND"`、`"OR"` 三种取值，没规定其他值的行为，所以不算违反契约。但 AST 节点和 `evaluate` 都是公开 API，类型合法的非法运算符会得到错误的布尔值而不是 `EvalError`。`parse()` 产出的 AST 不受影响。

COUNTS: H=0 M=0 L=1
