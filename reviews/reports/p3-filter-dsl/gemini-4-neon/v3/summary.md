# 评审汇总：p3-filter-dsl / gemini-4-neon (v3)

- **去重校准后问题数**：`0/1/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Parser uses an explicit `_ParseFrame` stack state machine instead of the recursive descent parser mandated by `SPEC.md` (fable)

## Low

1. Very long integer literals (> 4300 digits) leak CPython's `ValueError` instead of a filter error (astra)
2. Repeated `Literal` guard and `_MISSING` handling across comparison branches in `src/filter_dsl/evaluator.py` (astra)
3. Minor test gaps (`int` vs `float` AST type assertions, `OR` with false LHS returning RHS value, `list`/`dict` invalid-ordering `EvalError` cases, and `CompiledFilter.ast` / parse-error propagation) (astra, fable)
