# 评审汇总：p1-dag-scheduler-hl / opus-5.6 v2

- **去重校准后问题数**：`0/1/1`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. 同步抛错且重试耗尽时，快速失败模式仍会启动其他就绪任务。 — Astra H1

## Low

1. 未充分测试空 ID、非整数重试次数、新解锁任务与就绪任务的排序及双信号组合。 — Astra L1、Fable L1

## 评审统计

| 评审 | 耗时 | 边界情况 | 误报 | 定级偏高 |
| --- | ---: | --- | --- | --- |
| Astra | 43.4s | — | — | H1 |
| Fable | 210.5s | — | — | — |
