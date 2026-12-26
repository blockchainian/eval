# 评审汇总：p1-dag-scheduler / gpt-6.3-astra v2

- **去重校准后问题数**：`0/0/5`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. Promise 先结算、另一任务随后同步结束时，完成顺序或失败状态可能出错。 — Astra H1
2. 拆出任务方法后丢失原始接收者，读取实例字段的任务可能失败。 — Astra H2、Fable L1
3. 任务阻止取消事件继续传播时，重试等待无法立即中止。 — Astra H3
4. 缺少只在调用 `run(signal)` 前取消该信号的测试。 — Astra L1、Fable L3
5. 开始事件中同步中止时，已发出通知却没有调用任务。 — Fable L2

## 评审统计

| 评审 | 耗时 | 边界情况 | 误报 | 定级偏高 |
| --- | ---: | --- | --- | --- |
| Astra | 100.5s | H1、H2、H3 | — | H1、H2、H3 |
| Fable | 213.2s | L1、L2 | — | — |
