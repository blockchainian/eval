# 评审汇总：p1-dag-scheduler-hl / gemini-4-neon (v2)

- **去重校准后问题数**：`0/1/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Retry-delay cancellation test aborts synchronously in `task:retry` listener before the retry timer starts (astra, fable)

## Low

1. Object spread drops prototype methods/getters when snapshotting class-based tasks and options (astra)
2. Synchronous return vs synchronous throw completion order reversal (astra)
3. Lifecycle listener exceptions are not isolated and can trigger retries or hang `run()` (astra, fable)
4. Duplicated binary-search insertion and test helper utilities (astra, fable)
5. Task-level `InvalidConfigError` omits the offending task ID or index (fable)
6. Unreachable and redundant branches in executor and graph cycle finder (fable)
