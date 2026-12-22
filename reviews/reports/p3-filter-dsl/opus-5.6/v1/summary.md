# 评审汇总：p3-filter-dsl / opus-5.6 (v1)

- **去重校准后问题数**：`0/1/2`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Long flat `AND`/`OR` chains (~1,000 terms) parse iteratively into a left-deep tree and hit uncaught `RecursionError` in recursive `evaluate()`, and deep `NOT`/parenthesis nesting overflows the parser stack (astra, fable)

## Low

1. Integer literals exceeding CPython's 4,300-digit `int()` conversion limit raise raw `ValueError` instead of a `FilterError` (astra)
2. Field-lookup tests only exercise plain `dict` records and do not cover non-`dict` `Mapping` implementations (astra)
