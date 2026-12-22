# 评审汇总：p1-dag-scheduler-hl / opus-5.6 (v2)

- **去重校准后问题数**：`0/0/9`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. Synchronous return vs synchronous throw completion order reversal (`src/graph-execution.ts:151`) (astra)
2. Task rejected in the same synchronous turn right before `controller.abort()` is classified as `cancelled` instead of `failed` because `catch` inspects `signal.aborted` on microtask resumption (`src/graph-execution.ts:153`) (astra)
3. Re-entrant abort triggered inside a `skipped` `task:complete` listener leaves remaining downstream tasks in the skip loop marked `skipped` instead of `cancelled` (`src/graph-execution.ts:208`) (astra)
4. External abort and retry-delay listeners use `addEventListener('abort', ...)`, which can be suppressed if an earlier listener calls `stopImmediatePropagation()` (`src/retry-delay.ts:27`, `src/graph-execution.ts:76`) (astra)
5. Extreme finite numeric retry configs (`delayMs = 2 ** 86` or `maxRetries = 2 ** 53`) lose floating-point precision in chunked delay subtraction and attempt counting (`src/retry-delay.ts:23`, `src/graph-execution.ts:148`) (astra)
6. Malformed untyped inputs (BigInt/circular task IDs, `null`/`undefined` definitions, non-iterable `dependencies`) throw raw `TypeError` instead of `InvalidConfigurationError` (`src/errors.ts:20`, `src/task-graph.ts:54,69`) (fable)
7. Transitive-skip test makes `transitive` depend directly on `fails` as well as `direct`, so it does not isolate multi-hop skip propagation (`tests/execution.test.ts:388`) (astra)
8. Completion-order tests always resolve tasks in launch order and do not test out-of-order concurrent completion (`tests/execution.test.ts:73`) (astra)
9. Duplicated Kahn dependency-counting and ready-queue logic between `src/task-graph.ts` and `src/graph-execution.ts` (astra)
