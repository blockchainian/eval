# 评审汇总：p1-dag-scheduler / gpt-6.2-sol (v2)

- **去重校准后问题数**：`0/0/4`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. Synchronous fail-fast throw deferred to microtask allows sibling ready tasks to start in the same dispatch loop (astra)
2. Spreading task and retry policy breaks class-based `TaskDefinition` receivers and `RetryPolicy` prototype getters (astra)
3. Retry-delay cancellation test lacks a prompt-settlement timing assertion (astra)
4. Tests do not assert `status: 'cancelled'` and `attempts: 0` payloads on `task:complete` events (fable)
