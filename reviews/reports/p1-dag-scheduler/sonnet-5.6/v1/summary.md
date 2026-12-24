# 评审汇总：p1-dag-scheduler / sonnet-5.6 (v1)

- **去重校准后问题数**：`0/3/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. `continue-on-error` 模式下大量任务连续同步抛错会经由 `finishTask()` → `dispatch()` → `executeTask()` 同步递归导致调用栈溢出 (astra, fable)
2. `fail-fast` 模式下 `task:complete` 在 `abort()` 之前同步发出，监听器回调期间在途任务的 `ctx.signal.aborted` 仍为 `false` (astra)
3. 未验证构造器信号与 `run(signal)` 同时存在时的组合取消行为 (astra)

## Low

1. 同步返回与同步抛错混用时，完成顺序受 `await` 延迟影响颠倒 (astra)
2. `{ ...task.retry }` 浅拷贝会丢失原型 getter 定义的重试配置 (astra)
3. 运行时传入 `retry: null` 抛出原生 `TypeError` 而非 `InvalidConfigError` (astra)
4. 外部信号或重试等待依赖普通 `abort` 监听器，可被 `stopImmediatePropagation()` 截断 (astra)
5. `topologicalSort` 与 `DagRun` 重复实现 Kahn 算法的入度表、邻接表与就绪堆推进逻辑 (fable)
6. 重试取消测试未断言等待是否立即结束 (astra)
7. 线性依赖链未检查 `ctx.results`，`fail-fast` 与 `continue-on-error` 事件断言偏薄 (astra, fable)
