`npm run typecheck && npm test` exited 0: type checking passed and all 35 tests passed, with 0 failures, cancellations, skips, or todos. The passing suite does not catch the synchronous ordering defect or the lifecycle, retry, and configuration issues above.

Full review comments:

- [P2] Record synchronous successes before dispatching more tasks — /tmp/review-v1/ws/p1-dag-scheduler-hl/gemini-4-neon/src/runner.ts:238-246
  `await task.run(...)` defers a synchronous return but not a synchronous throw. With unbounded concurrency, if `a` returns normally and the next root `z` throws, the scheduler reports `['z', 'a']` even though `a` finished first. The same deferral lets `z` start ahead of `b` when `b` depends only on `a` and should be the next lexicographically ready task. Process synchronous returns before selecting the next task ([completion order and dispatch rules](SPEC.md#L38-L42)).

- [P2] Keep throwing lifecycle listeners from stranding a run — /tmp/review-v1/ws/p1-dag-scheduler-hl/gemini-4-neon/src/scheduler.ts:64-67
  If a listener throws during `task:start` or `task:retry`, `runTask()` rejects without recording a terminal result. Dispatch drops that rejection, so `run()` can remain pending and Node can report an unhandled rejection. A throw during successful completion can also prevent dependents from being released. Handle observer exceptions without interrupting the scheduler's state transitions or blocking subsequent listeners ([lifecycle contract](SPEC.md#L59-L64)).

- [P2] Honor retry delays beyond Node's single-timer limit — /tmp/review-v1/ws/p1-dag-scheduler-hl/gemini-4-neon/src/runner.ts:47-50
  A valid delay above `2_147_483_647` ms is passed straight to `setTimeout`, which turns it into a 1 ms timer. A task configured to retry after 30 days therefore retries almost immediately. Split long delays into bounded waits while preserving cancellation; the spec accepts finite nonnegative delays and requires waiting the configured duration ([accepted delay range](SPEC.md#L18)).

- [P2] Preserve declared settings when snapshotting configuration — /tmp/review-v1/ws/p1-dag-scheduler-hl/gemini-4-neon/src/scheduler.ts:18-21
  Object spread silently drops settings exposed by prototype getters on valid class instances. A retry policy with a `maxRetries` getter passes `validateTaskGraph()` but fails when supplied to `DagScheduler`; a scheduler options object with a `signal` getter likewise loses configuration-time cancellation at `src/scheduler.ts:36`. Snapshot the declared property values instead of relying on own enumerable keys ([configuration-time cancellation](SPEC.md#L55-L56)).

- [P3] Exclude inherited names from dependency lookups — /tmp/review-v1/ws/p1-dag-scheduler-hl/gemini-4-neon/src/runner.ts:15-15
  The frozen dependency object still inherits from `Object.prototype`. If a task named `constructor` is not a direct dependency, `'constructor' in ctx.dependencies` still returns `true`, and a lookup returns the inherited function rather than an absent value. Use a null-prototype record or a map so membership reflects only the declared direct dependencies ([dependency output contract](SPEC.md#L32-L34)).

- [P3] Reject explicit null concurrency and failure modes — /tmp/review-v1/ws/p1-dag-scheduler-hl/gemini-4-neon/src/graph.ts:67-69
  If configuration loaded from JSON supplies `null` for `concurrency` or `failureMode`, the `??` defaults here and at `src/graph.ts:82` silently select `Infinity` or `fail-fast`. Neither setting allows `null`; default only omitted values so explicit invalid settings reach `InvalidConfigError` ([validation contract](SPEC.md#L20-L21)).