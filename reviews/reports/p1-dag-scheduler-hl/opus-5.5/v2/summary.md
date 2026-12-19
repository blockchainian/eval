# 评审汇总：p1-dag-scheduler-hl / opus-5.5 (v2)

- **去重校准后问题数**：`0/1/5`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Quadratic full-graph rescan per failed task in continue-on-error mode (astra)

## Low

1. Synchronous return vs synchronous throw completion order reversal (astra)
2. Lifecycle listener exceptions are not isolated and can double-settle, corrupt active count, or hang `run()` (astra, fable)
3. Dependency graph deduplication and adjacency construction duplicated between `src/graph.ts` and `src/run.ts` (astra, fable)
4. Hand-rolled external signal forwarding instead of Node 26 built-in `AbortSignal.any` (fable)
5. No test asserts that retry exhaustion does not emit `taskRetry` on the final failed attempt (fable)
