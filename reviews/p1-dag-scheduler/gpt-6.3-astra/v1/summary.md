# 评审汇总：p1-dag-scheduler / gpt-6.3-astra v1

- **去重校准后问题数**：`0/0/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. 拆出任务方法后丢失原始接收者，读取实例字段的任务可能失败。 — Fable L1
2. 缺少只在调用 `run(signal)` 前取消该信号的测试。 — Astra L1、Fable L3
3. 开始事件中同步中止时，已发出通知却没有调用任务。 — Fable L2

## 评审统计

| 评审 | 耗时 | 边界情况 | 误报 | 定级偏高 |
| --- | ---: | --- | --- | --- |
| Astra | 43.7s | — | — | — |
| Fable | 213.2s | L1、L2 | — | — |
