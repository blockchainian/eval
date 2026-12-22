## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` → 退出码 0，`Ran 20 tests in 0.001s`，`OK`，20 个全过。

## Findings

### High
None.

### Medium
None.

### Low
1. **手工构造的 AST 里非法运算符被静默求值** (`src/filter_dsl/evaluator.py:82`)
   - **Evidence**: `UnaryExpr` 不校验 `operator` 均按 NOT 处理；`BinaryExpr` 遇到非法运算符直接返回左操作数结果；字段缺失与字段存在时对未知比较运算符处理不一致。
   - **Impact**: 手工构造 AST 写错运算符时返回错误布尔值而非 `EvalError`。

2. **防栈溢出和大整数的机制没有测试** (`src/filter_dsl/parser.py:109`)
   - **Evidence**: 解析器显式父栈、求值器显式 `pending` 栈以及 `int(Decimal(...))` 大整数解析均缺少对应深嵌套与超长整数用例。
   - **Impact**: 这部分额外复杂度的回归保护缺失。

COUNTS: H=0 M=0 L=2
