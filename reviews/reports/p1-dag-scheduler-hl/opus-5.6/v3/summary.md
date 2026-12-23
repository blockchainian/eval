# 评审汇总：p1-dag-scheduler-hl / opus-5.6 (v3)

- **去重校准后问题数**：`0/1/4`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. `continue-on-error` 模式下大量任务连续同步抛错会经由 `#settleActiveTask` → `#startReadyTasks` 同步递归导致调用栈溢出 (astra, fable)

## Low

1. 同步返回与同步抛错混用时，完成顺序受 `await` 延迟影响颠倒 (astra)
2. 外部信号或重试等待依赖普通 `abort` 监听器，可被 `stopImmediatePropagation()` 截断 (astra)
3. `continue-on-error` 在途任务测试中 `broken` 同步抛错先于 `inFlight` 启动，未覆盖真正在途场景 (astra)
4. `TaskIdQueue.size` 为未使用的死代码 (astra, fable)
