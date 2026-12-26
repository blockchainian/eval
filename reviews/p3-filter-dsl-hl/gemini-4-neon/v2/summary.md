# 评审汇总：p3-filter-dsl-hl / gemini-4-neon v2

- **去重校准后问题数**：`0/3/1`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 超长整数直接交给 `int`，超过默认位数限制时抛出未包装的 `ValueError`。 — Astra H1、Fable H1
2. 字符串到输入末尾仍未闭合时，错误指向开引号，未指向输入末尾。 — Astra H2
3. 现有断言无法检出 `NOT` 绑定范围和左右结合方向错误。 — Astra M1、Fable L1

## Low

1. 数值和字符串比较各自重复实现四种排序运算符的分派。 — Astra L1

## 评审统计

| 评审 | 耗时 | 边界情况 | 误报 | 定级偏高 |
| --- | ---: | --- | --- | --- |
| Astra | 84.6s | H1 | — | H1、H2 |
| Fable | 187.2s | H1 | — | H1 |
