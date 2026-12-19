# 评审汇总：p1-dag-scheduler / gemini-4-neon (v2)

- **去重校准后问题数**：`0/0/5`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. Synchronous return vs synchronous throw completion order reversal (astra)
2. Task normalization loses `this` receiver on `run` and prototype getters on `retry` (astra)
3. Duplicated Kahn graph setup with redundant `topologicalSort` on every `run()`, plus minor dead code (astra, fable)
4. Lifecycle listener exceptions are not isolated and can double-settle, retry, or hang `run()` (astra, fable)
5. Minor test coverage gaps in failure-mode terminal events, mid-run abort resolution, and reuse after failure/cancellation (astra, fable)
