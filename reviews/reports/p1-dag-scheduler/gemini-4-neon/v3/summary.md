# 评审汇总：p1-dag-scheduler / gemini-4-neon (v3)

- **去重校准后问题数**：`0/0/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

None.

## Low

1. Synchronous return vs synchronous throw completion order reversal (astra)
2. Synchronous listener ordering edge cases: aborting in `task:start` still invokes `task.run()`, and fail-fast emits `task:complete` before aborting sibling signals (astra)
3. Task normalization loses `this` receiver on `run` (astra)
4. Extreme and non-TS runtime config edge cases: `delayMs > 2^31-1` overflows `setTimeout`, `maxRetries >= 2^53` stalls attempt counter, and explicit `null` config values bypass validation (astra)
5. Duplicated settlement blocks and redundant state (`values` map and duplicated `retry` fields) in `run()` (astra, fable)
6. Unused `compareTaskIds` export in `src/graph.ts` and minor unused test helpers (astra, fable)
7. Test coverage and assertion gaps (`addTask` id/duplicate rejection and `validate()` untested; transitive skip test also depends directly on failing task; dual abort signals not tested together; cycle path edge direction not asserted) (astra, fable)
