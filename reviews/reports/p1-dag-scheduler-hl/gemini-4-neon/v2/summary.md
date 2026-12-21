# 评审汇总：p1-dag-scheduler-hl / gemini-4-neon (v2)

- **去重校准后问题数**：`1/1/3`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

1. Synchronously returning tasks settle a microtask late, so completionOrder and completion events report a later synchronously failing task first. (astra)

## Medium

1. Listener exceptions are not isolated and corrupt task accounting, leaving run() hanging or raising an unhandled rejection. (astra, fable)

## Low

1. Unsubscribe removes by listener identity, so a stale handle cancels a later re-subscription of the same function. (astra, fable)
2. Minor test gaps: both signals together, post-run non-mutation, completion events for cancelled tasks, and dispatch order of newly ready tasks. (astra, fable)
3. Localized duplication and dead code in scheduler.ts (duplicated validate/topological bodies, no-op abort, redundant attempts variable). (fable)
