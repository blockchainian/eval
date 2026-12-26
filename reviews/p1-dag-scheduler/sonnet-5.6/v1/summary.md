# 评审汇总：p1-dag-scheduler / sonnet-5.6 (v1)

- **去重校准后问题数**：`0/1/4`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. `continue-on-error` 模式下大量任务连续同步抛错会经由 `finishTask()` → `dispatch()` → `executeTask()` 同步递归导致调用栈溢出 (fable)

## Low

1. 同步返回与同步抛错混用时，完成顺序受 `await` 延迟影响颠倒 (astra)
2. `topologicalSort` 与 `DagRun` 重复实现 Kahn 算法的入度表、邻接表与就绪堆推进逻辑 (fable)
3. 重试取消测试未断言等待是否立即结束 (astra)
4. 线性依赖链未检查 `ctx.results`，`fail-fast` 与 `continue-on-error` 事件断言偏薄 (astra, fable)
