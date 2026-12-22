# 评审汇总：p3-filter-dsl-hl / opus-5.6 (v1)

- **去重校准后问题数**：`0/1/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Deeply nested parentheses (~250 levels) or chained `NOT` (~1,000) overflow the recursive parser and `Negation.matches` with uncaught `RecursionError` instead of `FilterError` (astra, fable)

## Low

1. Integer literals exceeding CPython's 4,300-digit conversion limit are rejected with `FilterSyntaxError` instead of parsed as `int` (astra)
2. `compile_filter` is a pure passthrough wrapper around `CompiledFilter(expression)` while both are publicly exported (fable)
3. Chained short-circuit tests always short-circuit on the first operand and do not distinguish second vs third operand evaluation order (astra)
