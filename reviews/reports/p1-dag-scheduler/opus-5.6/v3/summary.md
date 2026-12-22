# 评审汇总：p1-dag-scheduler / opus-5.6 (v3)

- **去重校准后问题数**：`0/2/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. `fail-fast` 模式下 `#startReadyTasks()` 同步循环不等待 `#runTask()`，独立任务 `a` 同步抛错时仍会继续启动 `b.run()` 后才触发取消 (astra)
2. 每次 `run()` 在 `topologicalSort()` 之后又重建依赖关系、入度表和就绪堆，重复核心图调度逻辑 (astra)

## Low

1. 同步返回与同步抛错混用时，结算顺序受 `await` 延迟影响颠倒 (astra)
2. 监听器在 `task:start` 中同步中止运行时仍会继续调用 `task.run()` (astra, fable)
3. `{ ...task.retry }` 浅拷贝会丢失原型 getter 定义的重试配置 (astra)
4. 运行时传入 `retry: null` 抛出 `TypeError` 而非 `InvalidConfigError` (astra)
5. 外部信号监听器调用 `stopImmediatePropagation()` 可截断取消传播 (astra)
6. `addTask` 对 `run` 保留活引用，与快照注释及同对象其他字段行为不一致 (fable)
