# 评审汇总：p3-filter-dsl-hl / gemini-4-neon (v3)

- **去重校准后问题数**：`0/0/4`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. Very long integer literals (> 4300 digits) leak CPython's `ValueError` instead of `FilterSyntaxError` (astra, fable)
2. Unterminated string error offset reports opening quote position instead of input length (astra)
3. Unreachable defensive branches in `src/filter_dsl/parser.py` and `src/filter_dsl/evaluator.py` (astra, fable)
4. Minor test gaps (`OR` with false LHS and true RHS result assertion, `FilterSyntaxError.message` never asserted, and tests relying on private `compiled._root`) (astra, fable)
