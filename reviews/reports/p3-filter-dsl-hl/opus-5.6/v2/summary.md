# 评审汇总：p3-filter-dsl-hl / opus-5.6 (v2)

- **去重校准后问题数**：`0/0/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. Integer literals exceeding CPython's 4,300-digit `int()` conversion limit are rejected with `FilterSyntaxError` (and locked in by a test), making valid long literals depend on interpreter configuration (`src/filter_dsl/lexer.py:151-156`) (astra, fable)
2. Unterminated strings report the opening-quote offset instead of end-of-input offset, a boundary ambiguity under `SPEC.md` (`src/filter_dsl/lexer.py:173`) (fable)
3. Associativity tests only assert final boolean results for chained `AND`/`OR`, which cannot distinguish left-associative from right-associative parsing (`tests/test_evaluation.py:197-209`) (astra)
