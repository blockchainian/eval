# 评审汇总：p1-dag-scheduler / gpt-6.3-astra (v3)

- **去重校准后问题数**：`0/1/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. `fail-fast` 模式下 `task:complete` 事件在 `controller.abort()` 之前同步发出，监听器回调期间运行中任务的 `ctx.signal.aborted` 仍为 `false` (astra)

## Low

1. 同步返回/抛错与已结算 Promise 混用时，完成顺序和失败分类可能受微任务时序影响 (astra)
2. 任务在暴露的 `AbortSignal` 上调用 `stopImmediatePropagation()` 可阻断重试等待取消 (astra)
3. 监听器在 `task:start` 中同步中止运行时，已发出 `task:start` 但未调用 `task.run` (fable)
4. 并发峰值测试中仅单个任务异步暂停，无法独立检出超额并发 (astra)
5. 重试取消测试未断言等待是否立即结束 (astra)
6. `fail-fast` 事件断言与失败/取消后的复用测试偏薄 (fable)
