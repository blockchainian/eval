# 评审汇总：p3-filter-dsl / gpt-6.3-astra v1

- **去重校准后问题数**：`0/0/1`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. 补充能区分 NOT 与 AND 优先级的测试。 — Astra L1

## 未计入的问题

1. 手工构造带未知布尔运算符的节点超出规格限定的取值，解析器不会生成此类节点。 — Fable L1

## 评审统计

| 评审 | 耗时 | 边界情况 | 误报 | 定级偏高 |
| --- | ---: | --- | --- | --- |
| Astra | 28.0s | — | — | — |
| Fable | 121.9s | — | L1 | — |
