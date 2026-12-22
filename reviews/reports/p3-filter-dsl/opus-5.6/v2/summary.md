# 评审汇总：p3-filter-dsl / opus-5.6 (v2)

- **去重校准后问题数**：`0/0/4`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. Integer literals exceeding CPython's 4,300-digit `int()` conversion limit are rejected with `ParseError` (and locked in by a test), making valid long literals depend on interpreter configuration (`src/filter_dsl/parser.py:196-204`) (astra, fable)
2. `evaluate()` does not validate operator strings on hand-built AST nodes, silently treating unknown `BinaryExpr`/`UnaryExpr` operators as AND/NOT or inferring `in` from RHS type (`src/filter_dsl/evaluator.py:58-88`) (fable)
3. Field-lookup tests only exercise plain `dict` records and do not cover non-`dict` `Mapping` implementations (`tests/test_filter_dsl.py:344-385`) (astra)
4. `LexError` and `ParseError` duplicate identical field declarations, `__init__`, and `__str__` logic (`src/filter_dsl/errors.py:8-35`) (astra)
