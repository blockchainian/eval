# 评审汇总：p1-dag-scheduler / opus-5.6 (v2)

- **去重校准后问题数**：`0/1/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Synchronously-throwing tasks under `continue-on-error` recurse synchronously (`#startReadyTasks` → `#runTask` → `#handleFailedAttempt` → `#failTask` → `#startReadyTasks`), risking stack overflow on large graphs (`src/dag-run.ts:240`) (astra, fable)

## Low

1. Synchronous return vs synchronous throw completion order reversal (`src/dag-run.ts:147`) (astra)
2. Cancelling inside a `task:start` listener still invokes `definition.run()` (`src/dag-run.ts:137`) (astra)
3. External abort and retry-delay listeners use `addEventListener('abort', ...)`, which can be suppressed if an earlier listener calls `stopImmediatePropagation()` (`src/dag-run.ts:70`, `src/abortable-delay.ts:28`) (astra)
4. Non-TypeScript runtime input `retry: null` throws native `TypeError` instead of `InvalidConfigError` (`src/task-validation.ts:15`) (astra)
5. Dependency deduplication test does not verify that the deduplicated dependency relationship is still enforced (`tests/scheduler.test.ts:233`) (astra)
6. `task:complete` events are not asserted on fail-fast and mid-run external abort paths (`tests/scheduler.test.ts:509`) (astra, fable)
