# 评审汇总：p3-filter-dsl / gemini-4-neon v2

- **去重校准后问题数**：`0/1/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 解析超过 Python 默认十进制转换上限的整数字面量时，直接抛出 `ValueError`。 — Astra H1、Fable L2

## Low

1. 测试直接读取联合类型中只有部分成员具备的字段。 — Astra L1
2. 未验证 `OR` 左侧为假且右侧正常返回时的结果。 — Astra L2
3. 布尔表达式用显式栈驱动，和题目指定的递归下降写法有差异。 — Fable L1

## 评审统计

| 评审 | 耗时 | 边界情况 | 误报 | 定级偏高 |
| --- | ---: | --- | --- | --- |
| Astra | 60.8s | H1 | — | H1 |
| Fable | 128.9s | L2 | — | — |
