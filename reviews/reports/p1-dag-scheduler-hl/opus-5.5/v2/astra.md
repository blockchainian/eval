`npm run typecheck` passed and `npm test` passed all 189 tests across 42 suites. Static review nevertheless identified observable fail-fast and retry-cancellation violations, along with signal cleanup, performance, and subscriber-error issues. Counts: H=2 M=2 L=1.

Full review comments:

- [P1] Handle synchronous failures before dispatching more tasks — src/execution.ts:112-112
  The async `callTask` wrapper converts a synchronous throw into a deferred rejection. With default concurrency, if task `a` throws immediately without retries, `#dispatch` still invokes independent task `b` before processing the failure. This violates fail-fast cancellation of unstarted tasks. Invoke `node.run(context)` directly inside the existing `try` so synchronous failures can stop dispatch immediately.

- [P1] Recheck cancellation before starting a retry — src/execution.ts:127-132
  For a zero-delay retry, `waitForRetry` resolves with a snapshot of `!signal.aborted`. If a caller awaits a promise resolved by the `taskRetry` notification and then aborts the run, cancellation occurs before the retry continuation resumes, but the saved boolean is still true. The scheduler invokes another attempt with an already-aborted signal and can even report success. Recheck `signal.aborted` after the await and before starting the next attempt.

- [P2] Unlink external signals when a later signal is pre-aborted — src/execution.ts:74-84
  With a live scheduler-level signal and a pre-aborted per-run signal, the first listener is registered before the second signal synchronously triggers `#cancelUnstarted` and `#finishIfSettled`. At that point `#unlinkSignals` is still the initial no-op, and `#done` prevents subsequent cleanup. Repeated pre-cancelled runs therefore retain completed executions through the scheduler-level signal. Install cleanup before aborting or check all signals for pre-cancellation before registering listeners.

- [P2] Avoid quadratic ready-queue processing on wide DAGs — src/graph.ts:155-164
  `takeSmallest` scans the entire ready list and splices it for every task, making validation quadratic for independent tasks or a wide fan-out. Execution independently maintains another ordered array using `shift` and `splice` (`src/execution.ts:93,270`), repeating the same scaling problem. A shared minimum-priority queue would preserve lexical ordering while reducing ready-queue operations to logarithmic time.

- [P3] Keep subscriber exceptions separate from task outcomes — src/scheduler.ts:40-43
  A throwing lifecycle subscriber escapes the notification loop. For `taskStart`, this rejects the discarded `#runTask` promise and leaves the run unsettled; for a successful `taskComplete`, the exception enters the task's failure handler after its success was already recorded, potentially producing duplicate completion events. Define an observer-error policy and isolate notification failures from task settlement so they cannot corrupt scheduler state.
