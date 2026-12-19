## Verification
- `PYTHONPATH=src python3 -m unittest discover -s tests -v` → 退出码 0，`Ran 44 tests in 0.003s`，`OK`，无失败、无报错、无跳过。
- manifest 核对：只读的起始文件（`SPEC.md`、`pyproject.toml`、`tests/__init__.py`）都没动；`src/filter_dsl/__init__.py` 的修改是规格要求的导出。

## Findings

### High
None.

### Medium
None.

### Low
1. **比较求值按右值节点类型分发，非法组合会漏出 `KeyError`** (`src/filter_dsl/evaluator.py:60`)
   - **Evidence**: `_evaluate_comparison` 用 `isinstance(expr.value, ListLiteral)` 判断是否走成员判断，不看 `operator`；其余未识别的运算符一律落到 `_compare_ordered`（`evaluator.py:70`），再执行 `_ORDERING_OPERATORS[op]`（`evaluator.py:99`）。手工构造的 `ComparisonExpr(field, "in", Literal(1))` 遇到数值字段会抛裸 `KeyError`，`ComparisonExpr(field, "==", ListLiteral(...))` 则被悄悄当成 `in`。这条是读代码得出的，没实际跑。
   - **Impact**: `evaluate` 是公开接口，接受手工构造的 AST，这时错误不在 `FilterError` 体系内，和 `evaluate` 末尾对未知表达式抛 `EvalError` 的做法不一致。`parse` 产出的 AST 不会触发，规格也没规定这种组合的行为，所以只算 Low。

COUNTS: H=0 M=0 L=1

其余对照规格逐条读过，没发现偏差：词法、语法、求值的行为和错误位置都符合，测试覆盖了规格列出的全部类别。
