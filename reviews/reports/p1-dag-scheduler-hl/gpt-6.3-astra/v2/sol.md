The scheduler can invoke a task after cancellation and misclassify a rejection that occurred before cancellation. `npm run typecheck && npm test` exited 0: typecheck passed, and all 28 tests passed across 10 suites, with 0 failures, cancellations, skips, or todos.

Full review comments:

- [P2] Recheck cancellation before invoking the task — src/execute.ts:42-48
  If a synchronous `start` subscriber aborts the run, `executeTask` still calls `task.run` because it checks the signal only before notifying subscribers. The task can then perform side effects and report success even though its function had not been invoked when cancellation occurred. Recheck the signal after the notification and count only actual invocations, so this case is cancelled with zero attempts on the first start ([SPEC.md:55–62](SPEC.md#L55-L62)).

- [P2] Preserve rejections that occur before cancellation — src/execute.ts:48-54
  If a caller rejects an active task's promise and then aborts the run in the same callback, the `await` rejection handler runs afterward and sees `signal.aborted`. For a task with no retries left, this reports `cancelled` and drops its error and completion-order entry even though it rejected before cancellation. Classify the outcome using the order of rejection and cancellation rather than the signal state when the handler resumes ([SPEC.md:35–38](SPEC.md#L35-L38), [SPEC.md:55–58](SPEC.md#L55-L58)).

- [P3] Prevent subscriber errors from interrupting fail-fast — src/scheduler.ts:88-95
  If a completion subscriber throws while observing a failed task, `record` exits before `finish` aborts the run. With concurrency 2, another active task can then finish and dispatch a queued task even after `run()` has rejected. Keep subscriber errors from interrupting terminal bookkeeping and shutdown, regardless of how those errors are reported ([SPEC.md:48–51](SPEC.md#L48-L51)).

- [P3] Use terminal results as the single source for outputs — src/scheduler.ts:54-55
  `results` already stores each successful task's output, so `outputs` adds a second map entry for every successful task without avoiding a lookup. Build dependency inputs from successful results and derive the success flag from terminal statuses to remove the extra per-run storage and bookkeeping.
