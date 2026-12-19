# 评审汇总：p3-filter-dsl-hl / gpt-6.3-astra (v2)

- **去重校准后问题数**：`0/0/2`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. Immutability test assigns to method `matches` instead of dataclass field `expression` (astra)
2. `FilterSyntaxError` duplicates mutable `position` and `offset` attributes (fable)
