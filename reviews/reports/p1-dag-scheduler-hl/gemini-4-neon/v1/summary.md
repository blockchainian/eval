# 评审汇总：p1-dag-scheduler-hl / gemini-4-neon (v1)

- **去重校准后问题数**：`0/2/8`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. `fail-fast` 模式下 `invokeTask` 将同步异常包装为 rejected Promise 延后处理，调度循环在微任务前仍会继续启动其他就绪任务 (astra)
2. 执行状态重复维护（`activeCount`/`settledCount`/`outputs`），并伴随多处不可达守卫与重复字符串比较器 (astra, fable)

## Low

1. 监听器在 `task-start` 中同步中止运行时仍会继续调用任务函数 (astra, fable)
2. 超过 32 位上限的 `delayMs` 直接传给 `setTimeout` 会溢出为 1ms (astra, fable)
3. `concurrency: null` 和 `failureMode: null` 被 `??` 静默回退为默认值而未抛 `InvalidConfigurationError` (astra, fable)
4. 空白依赖 ID 抛出 `InvalidConfigurationError` 而非 `UnknownDependencyError` (fable)
5. 归一化拆取 `task.run` 丢失原对象 `this` 接收者 (astra)
6. 缺少双取消信号同时传入的组合测试用例 (astra)
7. 缺少区分启动顺序与实际完成顺序的反序完成测试 (astra)
8. 生命周期事件字段、预取消完成事件、原始任务定义不可变性测试覆盖不足及三个测试文件重复实现 `createDeferred` (astra, fable)
