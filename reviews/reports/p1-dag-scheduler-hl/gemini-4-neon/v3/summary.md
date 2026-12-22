# 评审汇总：p1-dag-scheduler-hl / gemini-4-neon (v3)

- **去重校准后问题数**：`0/1/8`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. Synchronously-throwing task settles inside the `dispatch()` loop before yielding, preventing ready siblings from starting in fail-fast mode (fable)

## Low

1. Task is still invoked if the run is cancelled from a `taskStart` listener (astra, fable)
2. Very large valid `delayMs` (> 2^31-1 ms) overflows Node.js `setTimeout` to ~1 ms (astra, fable)
3. Dependency view inherits from `Object.prototype` instead of using a null-prototype object (astra, fable)
4. Unreachable defensive branches, duplicated cancellation state checks, and unused return value in `src/execution.ts` (astra, fable)
5. Minor test gaps (dual abort signal combination, `failed`/`skipped` completion events, fail-fast with sync throws/retries, and non-mutation of original task definitions) (astra, fable)
6. Synchronous return vs synchronous throw completion order reversal, and same-turn reject-before-abort recorded as `cancelled` (astra)
7. `cancelRun` and fail-fast emit synchronous completion notifications before aborting `internalSignal` (astra)
8. Task invocation binds `this` to internal `NormalizedTask`, losing original receiver and potentially exposing internal state; `maxRetries >= 2^53` stalls attempt counter (astra)
