# 评审汇总：p1-dag-scheduler / gemini-4-neon (v4)

- **去重校准后问题数**：`0/2/9`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. `run()` 为 370 余行巨型函数，混合多种职责且重复维护运行状态与两套取消结算逻辑 (astra, fable)
2. 取消与 `fail-fast` 测试覆盖不足：缺少构造器与 `run(signal)` 组合取消用例，且 `fail-fast` 清理等待断言不可靠 (astra)

## Low

1. 同步返回与同步抛错混用时，完成顺序受 `await` 微任务推迟影响 (astra)
2. 监听器在 `task:start` 中同步中止运行时仍会继续调用 `task.run` (astra)
3. 超过 32 位上限的 `delayMs` 直接传给 `setTimeout` 会溢出提前触发 (astra)
4. `addTask` 拆取 `task.run` 后丢失原对象 `this` 接收者 (astra, fable)
5. `onEvent` 使用 `Set` 存储监听器，过期退订函数会删除后续重复注册的同一回调 (astra, fable)
6. 运行时传入 `retry: null` 抛出 `TypeError` 而非 `InvalidConfigError` (astra)
7. 外部 `AbortSignal` 监听器调用 `stopImmediatePropagation()` 可截断调度器取消监听 (astra)
8. `run()` 内存在多处不可达防御分支死代码 (fable)
9. 部分终态 `task:complete` 事件、失败/取消后复用及深链 DFS 栈深度测试不足 (astra, fable)
