# 评审汇总：p1-dag-scheduler / opus-5.5 (v2)

- **去重校准后问题数**：`0/1/6`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Quadratic full-graph rescan on every post-abort settlement and every `continue-on-error` failure (astra)

## Low

1. Synchronous fail-fast throw deferred to promise callback allows sibling ready tasks to start in the same dispatch loop (astra)
2. Synchronous return vs synchronous throw completion order reversal (astra)
3. `validate()` reads live `definition.deps` while execution reads snapshotted `deps`, allowing deadlock if a caller mutates `deps` after registration (astra)
4. Duplicated Kahn dependency indexing/release logic between `src/graph.ts` and `src/execution.ts`, plus double `sortByKahn` in `topologicalSort` (astra, fable)
5. Retry policy validated before duplicate-ID check, reversing SPEC order on doubly-invalid tasks (astra, fable)
6. Lifecycle listener exceptions are not isolated and hang `run()` with an unhandled rejection (fable)
