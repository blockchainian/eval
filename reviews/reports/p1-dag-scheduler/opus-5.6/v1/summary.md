# 评审汇总：p1-dag-scheduler / opus-5.6 (v1)

- **去重校准后问题数**：`0/2/8`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Synchronous throwing tasks under `continue-on-error` recurse synchronously (`#startReadyTasks` → `#runTask` → `#finishRunningTask`), risking stack overflow on large graphs (astra, fable)
2. Ready queue uses binary search with `Array.prototype.splice`/`shift`, causing O(n²) element shifts on wide graphs registered in descending ID order (astra)

## Low

1. Synchronous return vs synchronous throw completion order reversal (astra)
2. `delayMs > 2^31 - 1` overflows Node's 32-bit `setTimeout` and fires in 1 ms (astra)
3. Retry policy validated before duplicate-ID check, reversing SPEC order on doubly-invalid tasks (astra, fable)
4. Non-TypeScript runtime inputs (`retry: null`, `Symbol` config values) throw native `TypeError` instead of `InvalidConfigError` (astra)
5. Cancelling inside a `task:start` listener still invokes `task.run(ctx)` (astra)
6. Dual-signal test omits aborting the constructor signal first when both signals are provided (astra)
7. Simultaneous-rejections test uses synchronous throws so the second task never starts (`attempts: 0`) (astra, fable)
8. Duplicated Kahn dependency-counting and release logic between `src/graph.ts` and `src/scheduler.ts` (astra)
