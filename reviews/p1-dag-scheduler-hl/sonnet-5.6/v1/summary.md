# 评审汇总：p1-dag-scheduler-hl / sonnet-5.6 (v1)

- **去重校准后问题数**：`0/1/10`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. `fail-fast` 模式下 `runTask` 在 `await attemptTask()` 之后才触发取消，独立任务 `a` 同步抛错时派发循环仍会先启动 `b.run()` (astra)

## Low

1. `continue-on-error` 模式下同步返回与同步抛错混用时，完成顺序受 `await` 延迟影响颠倒 (astra)
2. 监听器在 `start` 事件中同步取消运行时，会发出一次无对应任务调用的 `start` 通知 (fable)
3. `dependencyOutputs` 声明为 `ReadonlyMap`，运行时传入普通 `Map` 可经收窄后修改 (astra)
4. 运行时传入 `retry: null`、BigInt 或 Symbol 等非法配置时抛出原生 `TypeError` 而非 `ConfigurationError` (astra, fable)
5. `validate()` 未检查 `task.run` 是否可调用，非函数值延迟到执行阶段才报错 (astra)
6. 外部信号依赖普通 `abort` 监听器，可被 `stopImmediatePropagation()` 截断 (astra)
7. `isDispatching` 重入保护在当前调用结构下为不可达死代码 (astra, fable)
8. `concurrency` 与 `failureMode` 默认值在 `buildValidatedGraph` 与 `run()` 中重复计算 (fable)
9. 重试取消测试未断言等待是否立即结束 (astra)
10. 取消路径下（`fail-fast` 与外部取消）缺少 `complete` 事件断言 (fable)
