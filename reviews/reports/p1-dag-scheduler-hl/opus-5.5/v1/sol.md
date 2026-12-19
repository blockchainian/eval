Fail-fast can start work after a synchronous terminal failure, and cancellation during a completion notification can settle a task twice. `npm run typecheck && npm test` exited 0: typecheck passed and all 93 tests passed, with 0 failed, cancelled, or skipped.

Full review comments:

- [P1] Stop dispatch as soon as a task exhausts its retries — /tmp/review-v1/ws/p1-dag-scheduler-hl/opus-5.5/src/execution.ts:82-84
  With default concurrency, if ready task `a` throws synchronously with no retries left, `attempt()` already knows it failed, but `runTask()` waits for a promise continuation before cancelling. The dispatch loop starts ready task `b` in the meantime, so `b` can perform work and succeed instead of being cancelled with zero attempts. Make the terminal failure stop dispatch before the scheduler can invoke another task, and add a regression test with two independent ready tasks ([SPEC.md:48–51](SPEC.md#L48-L51)).

- [P2] Preserve completion order for synchronous task outcomes — /tmp/review-v1/ws/p1-dag-scheduler-hl/opus-5.5/src/execution.ts:117-121
  In continue-on-error mode, if independent task `a` returns synchronously and then `b` throws synchronously, `completionOrder` is `['b', 'a']`. The `await` defers `a`'s successful return, but `b` takes the synchronous catch path and its result is processed first. Handle synchronous returns and throws at the same settlement boundary so a later throw cannot overtake an earlier return ([SPEC.md:35–38](SPEC.md#L35-L38)).

- [P2] Prevent cancellation from settling skipped tasks twice — /tmp/review-v1/ws/p1-dag-scheduler-hl/opus-5.5/src/execution.ts:165-169
  In continue-on-error mode, if `a` fails in the chain `a → b → c` and a completion subscriber aborts the run when `b` is skipped, cancellation settles `c` as cancelled. The skip loop then resumes, settles `c` again as skipped, and overwrites its first result. Only skip tasks still pending at the point of settlement, and test cancellation from this synchronous notification ([SPEC.md:58–64](SPEC.md#L58-L64)).

- [P2] Preserve task methods when snapshotting definitions — /tmp/review-v1/ws/p1-dag-scheduler-hl/opus-5.5/src/scheduler.ts:18-23
  A class instance with an `id` field and a normal prototype `run(context)` method satisfies `TaskDefinition`, but the constructor's spread drops `run`. The graph validates and execution reports a `TypeError` without invoking the supplied method. Capture the declared task fields explicitly and preserve the receiver for method-based task functions ([SPEC.md:17–18](SPEC.md#L17-L18)).

- [P3] Keep listener exceptions from stranding the run — /tmp/review-v1/ws/p1-dag-scheduler-hl/opus-5.5/src/scheduler.ts:54-57
  If a subscriber throws during `taskComplete`, the exception rejects the detached `runTask()` promise before it can dispatch remaining tasks or finish the run. A throwing progress or logging callback can therefore leave `run()` pending and raise an unhandled rejection. Define how listener errors are reported without letting them interrupt scheduler state transitions ([SPEC.md:59–64](SPEC.md#L59-L64)).

- [P3] Honor retry delays beyond Node's single-timer limit — /tmp/review-v1/ws/p1-dag-scheduler-hl/opus-5.5/src/execution.ts:223-226
  Validation accepts any finite nonnegative delay, but Node turns a `setTimeout` delay above 2,147,483,647 ms into a 1 ms timer. For example, a valid 30-day backoff retries almost immediately. Wait in bounded, abortable intervals against the requested deadline rather than passing the whole delay to one timer ([SPEC.md:18](SPEC.md#L18), [SPEC.md:43–46](SPEC.md#L43-L46)).

- [P3] Build the reverse dependency index once — /tmp/review-v1/ws/p1-dag-scheduler-hl/opus-5.5/src/plan.ts:65-72
  `sortTopologically()` constructs the full reverse dependency index in `src/topology.ts:11–20`, then `buildPlan()` traverses the same edges to construct it again. Build the index once and share it between topological sorting and execution planning to remove a full graph pass and keep dependency indexing in one place.