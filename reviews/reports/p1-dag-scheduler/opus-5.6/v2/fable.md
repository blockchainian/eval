## Verification
- `npm run typecheck` (`tsc --noEmit`): **pass**, exit 0, no diagnostics.
- `npm test` (`node --test tests/*.test.ts`): **pass**, exit 0, 56 tests in 15 suites, 0 failed, 0 skipped.
- `SPEC.md` designates no read-only files; the only modified template file is `src/index.ts`, which the spec requires to be the barrel re-export.
- Everything else below is from static reading only; no ad-hoc probes were run.

## Findings

### High
None.

I traced each area of `SPEC.md` against the code and found no contract violation:
- **Errors and validation**: error hierarchy and `name` fields, `validateGraph` ordering, cycle content, constructor and `addTask` validation and dep dedup.
- **Sorting and dispatch**: `topologicalSort` tie-breaking, lexicographic dispatch, concurrency slot held across retry delays.
- **Retries**: off-by-one on `maxRetries`, abort during the retry delay.
- **Failure modes and cancellation**: fail-fast and continue-on-error settlement, pre-aborted and mid-run external abort from either signal.
- **Events and reuse**: exactly-once `task:complete`, including when a listener aborts re-entrantly; fresh state per `run()`.

### Medium
1. **Synchronously-throwing tasks are settled inside the dispatch loop, giving unbounded recursion in `continue-on-error`** (`src/dag-run.ts:240`)
   - **Evidence**: When `definition.run(...)` throws synchronously (`src/dag-run.ts:147`), nothing is awaited before the failure is handled. The `catch` calls `#handleFailedAttempt` (`:149`), which calls `#failTask` (`:174`), which in `continue-on-error` calls `#startReadyTasks()` again (`:240`). All of that happens while the outer `#startReadyTasks` loop (`:121-130`) is still on the stack. Each consecutive ready task that throws synchronously with no retry left adds about four frames, and nothing unwinds until a task goes async or the queue drains. This holds even at `concurrency: 1`, because the failed task frees its slot before the nested dispatch. The success path does not recurse, since it always passes through an `await`.
   - **Impact**: A large batch of ready tasks that throw synchronously (my estimate is a few thousand; the threshold was not measured) should exhaust the call stack. The resulting `RangeError` would surface inside the `void`-ed `#runTask` promise (`:129`), so I expect an unhandled rejection or a `run()` that never resolves, rather than a `'failed'` result per task. This is a robustness defect at scale, not a spec violation at normal sizes. The suite only exercises it one level deep (`tests/scheduler.test.ts:584-597`), although the candidate does stress `validateGraph` with a 50,000-node chain (`:163-169`).

### Low
1. **Completion events are not asserted on the fail-fast and mid-run-abort paths** (`tests/scheduler.test.ts:509`)
   - **Evidence**: The fail-fast test (`:509-551`) and both mid-run abort tests (`:642-658`) check only `summary` statuses, attempts and `order`. `task:complete` with `status: 'cancelled'` is asserted only for the pre-aborted case (`:636-639`).
   - **Impact**: A regression that dropped or duplicated `task:complete` for unstarted tasks cancelled by a failure, or for in-flight tasks cancelled by an abort, would not be caught (Behavioral Requirements 5–7). The implementation is correct by inspection and every required test category is otherwise covered.

COUNTS: H=0 M=1 L=1
