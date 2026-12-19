`npm run typecheck && npm test` passed (exit code 0): 35 tests passed across 13 suites, 0 failed, 0 cancelled, 0 skipped. The implementation nevertheless reverses completion chronology for mixed synchronous outcomes and can leave executions unsettled when a lifecycle listener throws.

Full review comments:

- [P2] Preserve chronological completion order for synchronous tasks — /tmp/review-v1/ws/p1-dag-scheduler-hl/gemini-4-neon/src/runner.ts:239-245
  With two independent tasks under default concurrency, if `a` returns a synchronous value and `b` throws synchronously, the `await` defers processing `a` until a microtask, while `b` immediately enters the catch block. Both the completion notifications and `completionOrder` consequently report `['b', 'a']`, even though `a` finished before `b` was invoked. Handle synchronous results without suspending execution and add a regression test mixing synchronous success and failure.

- [P3] Prevent listener exceptions from stranding scheduler runs — /tmp/review-v1/ws/p1-dag-scheduler-hl/gemini-4-neon/src/scheduler.ts:64-67
  If a lifecycle subscriber throws during `task:start`, the exception escapes `runTask` before the task is settled. Its `finally` block releases the concurrency slot, but `settledCount` can never reach `totalTasks`, and the rejected promise is discarded by `void runTask(taskId)` in `runner.ts:348`. This leaves `run()` pending and produces an unhandled rejection. Define a listener-error policy that preserves scheduler settlement or explicitly rejects the run with cleanup.