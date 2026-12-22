## Verification
- `npm run typecheck` (`tsc --noEmit`): **pass**, exit 0, no diagnostics.
- `npm test` (`node --test tests/*.test.ts`): **pass**, exit 0 — 36 tests, 15 suites, 36 pass, 0 fail, 0 skipped.
- Manifest check: `src/index.ts` is the only modified template file and `SPEC.md` does not mark it read-only. `SPEC.md`, `package.json`, `tsconfig.json` and `types/node-test.d.ts` are unchanged, and no dependencies were added.

## Findings

### High
None.

### Medium
1. **A synchronously-throwing task is settled inside the dispatch loop, so ready siblings are never started** (`src/execution.ts:266-349`, `src/execution.ts:359-374`)
   - **Evidence**: `runSingleTask` handles the terminal outcome inline in the same async function. When `task.run(context)` throws synchronously on a final attempt, the `catch` at line 275, `recordTerminalOutcome` (325) and `cancelRun` (343) all run before the first `await`, while `dispatch()` is still in its `while` loop at 359. Traced statically for fail-fast, unbounded concurrency, roots `a: () => { throw e }` and `b: async () => 'ok'`: `a` is popped, fails and cancels the run, so `b` is settled `cancelled` with 0 attempts and never invoked. If `a` is instead `async () => { throw e }`, the `await` yields, `b` starts, and `b` ends `succeeded` with 1 attempt. The outcome also flips with ID order: if the throwing task sorts after its sibling, the sibling is already in flight.
   - **Impact**: Requirement 6 treats "throws synchronously or rejects" as equivalent, and requirement 5 says ready tasks with available capacity are started. Here a sibling's status, attempt count and `taskStart` event depend on how the failing task throws. The behaviour is defensible under a literal reading of requirement 7 ("do not start any remaining unstarted tasks"), which is why this is not rated High. No test covers it: every fail-fast test fails only after an `await delay(...)`.

### Low
1. **A task is still invoked after the run is cancelled from a `taskStart` listener** (`src/execution.ts:253-267`)
   - **Evidence**: `emit({ type: 'taskStart' })` at 253 is followed unconditionally by `task.run(context)` at 267, with no re-check of `cancelled`. A listener that aborts the external signal during `taskStart` (first attempt or a retry attempt) triggers `cancelRun` synchronously, yet the task function is then called with an already-aborted signal and counts as an attempt.
   - **Impact**: Boundary case of requirement 8 (no new invocations once cancelled). The spec does not say whether an emitted `taskStart` commits the invocation, so this is an ambiguity, not a clear violation.

2. **Dependency view inherits from `Object.prototype`** (`src/execution.ts:26`)
   - **Evidence**: `const deps: Record<string, unknown> = {}` is used instead of a null-prototype object. For a task that does not depend on tasks named `constructor`, `toString`, `valueOf` and similar, `ctx.dependencies.constructor` returns a function and `'toString' in ctx.dependencies` is `true`.
   - **Impact**: Requirement 4 says the view holds direct dependencies only. Keyed lookups for non-dependency IDs that collide with prototype members return non-`undefined` values. The existing special-name test (`tests/execution-and-concurrency.test.ts:115-127`) only reads keys that are declared dependencies.

3. **Very large valid `delayMs` values overflow `setTimeout`** (`src/execution.ts:53-56`, `src/graph.ts:77`)
   - **Evidence**: Validation accepts any finite `delayMs >= 0`, and the value is passed straight to `setTimeout`. Node clamps delays above 2,147,483,647 ms to 1 ms (with a `TimeoutOverflowWarning`).
   - **Impact**: Requirement 6 ("wait the configured delay") is not honoured for delays above about 24.8 days; the retry fires almost immediately. Extreme input only.

4. **Unreachable and redundant code in the executor** (`src/execution.ts:317-323`, `195`, `276`, `297`, `365-367`, `144/173`)
   - **Evidence**:
     - The `finalOutcome === undefined` fallback (317-323) can never run: `maxAttempts >= 1` and every loop exit assigns `finalOutcome`.
     - `if (!internalSignal.aborted)` (195) is always true, because `cancelRun` is the only abort site and is already guarded by `cancelled`.
     - `cancelled || internalSignal.aborted` (276, 297) checks two flags for the same state; the signal is aborted only inside `cancelRun`.
     - The `!== 'pending'` skip after `readyHeap.pop()` (365-367) is unreachable: a task in the heap has all dependencies succeeded, and the heap is cleared on cancel.
     - The boolean returned by `recordTerminalOutcome` (144, 173) is ignored by all three callers.
   - **Impact**: Localised dead code and duplicated cancellation state; no behavioural effect.

5. **Minor test gaps** (`tests/execution-and-concurrency.test.ts:198-234`, `tests/retries-and-failure-modes.test.ts:123-193`)
   - **Evidence**: The reusability test mutates caller inputs after construction and checks the scheduler ignores them, but never asserts that the original task definitions are unchanged after runs. Fail-fast has a single test with an asynchronously failing task; there is no synchronous-throw case and no case with retries. Completion events are asserted only for `succeeded` and `cancelled`, not `failed` or `skipped`.
   - **Impact**: All required test categories in `SPEC.md` are present, but the "without mutating original task definitions" clause is not directly asserted and the Medium finding goes undetected.

COUNTS: H=0 M=1 L=5
