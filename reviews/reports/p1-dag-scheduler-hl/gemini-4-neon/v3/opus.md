## Verification
- `npm run typecheck` passed: `tsc --noEmit` exited with code 0 and printed no diagnostics.
- `npm test` passed: `node --test tests/*.test.ts` ran 56 tests in 16 suites, with 56 passing and 0 failing.

## Findings

### High
None.

### Medium
1. **A throwing lifecycle listener leaves the run pending forever and causes an unhandled rejection** (`src/executor.ts:339`)
   - **Evidence**: `runTask` sends the `start` event (`src/executor.ts:339-343`) outside its `try` block. If a subscriber throws, the promise from `runTask` rejects. `dispatchReadyTasks` started it with `void runTask(task)` (`src/executor.ts:455`), so nothing handles that rejection. `activeCount` is never decremented and the task never gets an outcome, so `finishIfDone` never resolves the run promise. The same pattern shows up in two other places. `settleTask` sends `complete` (`src/executor.ts:251`) after the outcome is stored but before the code that unlocks dependents, skips them or cancels the run. The `retry` event is sent at `src/executor.ts:366` inside a `catch`, so a throw there also escapes `runTask`. Every listener call is unguarded (`src/events.ts:29`).
   - **Impact**: Section 9 of `SPEC.md` requires notifications to be delivered synchronously while the run is under way. With this code, one faulty subscriber leaves `run()` unresolved forever. Node's default handling of unhandled rejections can also stop the process. The run's state is left half-updated, which breaks the requirement that every task reaches a terminal status and that the run completes.

### Low
1. **Two different structures keep the same ordered set of ready tasks** (`src/graph.ts:164`, `src/executor.ts:32`)
   - **Evidence**: `graph.ts` builds its own binary min-heap (`pushMinHeap`/`popMinHeap`, about 65 lines) to order ready tasks in the topological sort. `executor.ts` keeps ready tasks in a separate array using binary-search insertion (`insertSorted`) and takes them out with `readyQueue.shift()`. Both keep ready task IDs ordered by `compareTaskIds`, but each has its own implementation.
   - **Impact**: The rule that ready tasks are picked in lexicographical order is maintained in two places. This adds avoidable code but doesn't change behavior.

2. **`null` concurrency or failure mode is accepted instead of rejected** (`src/graph.ts:59`, `src/graph.ts:71`)
   - **Evidence**: `options?.concurrency ?? Infinity` and `options?.failureMode ?? 'fail-fast'` turn an explicit `null` into the default value. The validation that follows never sees the `null`.
   - **Impact**: `SPEC.md` requires invalid concurrency and failure-mode settings to be rejected with an error that names the setting. Untyped JavaScript callers can pass `null` and get unbounded concurrency or fail-fast mode without any error. This is a minor gap at a validation edge.

COUNTS: H=0 M=1 L=2
