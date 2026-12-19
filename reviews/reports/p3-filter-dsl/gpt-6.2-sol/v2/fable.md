## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v`：通过，`Ran 18 tests in 0.002s`，`OK`，退出码 0。
- 只读文件没被动：manifest 里 `modified_template_files` 只有 `src/filter_dsl/__init__.py`，这是规格要求填写的导出文件。

## Findings

### High
None.

### Medium
None.

### Low
1. **求值器不校验 AST 的 operator，手工构造的 AST 会静默算错或漏出 `KeyError`** (`src/filter_dsl/evaluator.py:50`)
   - **Evidence**: 三处都只靠解析器保证 AST 形状。
     - `evaluator.py:50`：`in` 按 `isinstance(expr.value, ListLiteral)` 判断，不看 `operator`，所以 `ComparisonExpr(f, "==", ListLiteral(...))` 会被当成成员判断。
     - `evaluator.py:64`：`_ORDERING[operator]` 没有兜底，`ComparisonExpr(f, "in", Literal(1))` 遇到数值字段会抛裸 `KeyError`，不是 `EvalError`。
     - `evaluator.py:73-75`：`BinaryExpr` 的 operator 只要不是 `"AND"` 就按 OR 算，比如小写 `"and"`。
   - **Impact**: `evaluate(expr, record)` 是公开 API，这些 AST 在字段类型上都合法。规格没规定这种输入的行为，`parse()` 产出的 AST 不受影响，所以只算内部类型安全缺口。

COUNTS: H=0 M=0 L=1
