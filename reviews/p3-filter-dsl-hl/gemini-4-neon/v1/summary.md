# 评审汇总：p3-filter-dsl-hl / gemini-4-neon v1

- **去重校准后问题数**：`0/2/0`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 超长整数直接交给 `int`，超过默认位数限制时抛出未包装的 `ValueError`。 — Fable H1
2. 现有断言无法检出 `NOT` 绑定范围和左右结合方向错误。 — Astra M1、Fable L1

## Low

None.

## 评审统计

| 评审 | 耗时 | 边界情况 | 误报 | 定级偏高 |
| --- | ---: | --- | --- | --- |
| Astra | 43.7s | — | — | — |
| Fable | 187.2s | H1 | — | H1 |
