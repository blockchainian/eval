`npm run typecheck` passed. `npm test` passed all 104 tests across 24 suites, with zero failures, cancellations, or skips. The implementation nevertheless reverses chronological completion order for mixed synchronous successes and failures. COUNTS: H=1 M=1 L=2

Full review comments:

- [P1] Preserve completion order for synchronous successes and failures — /tmp/eval-all-reviews/ws/p1-dag-scheduler-hl/opus-5.5/astra/src/run.ts:118-121
  For two independent synchronous tasks where `a` returns a value and `b` throws, the unconditional `await` defers recording `a`'s success, while `b`'s exception is handled immediately. Consequently, both completion notifications and `completionOrder` report `['b', 'a']` even though `a` finished before `b` was invoked. Handle synchronous results and exceptions consistently to preserve the chronological completion requirement in SPEC.md §4.

- [P2] Avoid rescanning the entire graph for every failed task — /tmp/eval-all-reviews/ws/p1-dag-scheduler-hl/opus-5.5/astra/src/run.ts:188-200
  In continue-on-error mode, every failure calls `#settleUnstarted`, which scans the entire topological order even when the failed task has no dependents. A batch of N independent failing tasks therefore incurs quadratic work, and failures with shared descendants also repeatedly traverse already-skipped branches. Settle affected tasks directly during traversal and stop traversing branches that have already been skipped.

- [P3] Keep listener exceptions separate from task failures — /tmp/eval-all-reviews/ws/p1-dag-scheduler-hl/opus-5.5/astra/src/run.ts:116-121
  A subscriber throwing during a successful `taskComplete` notification causes the surrounding catch block to treat the listener exception as a task failure, potentially retrying an already successful task or recording a second terminal outcome. Exceptions during `taskStart` or `taskRetry` instead escape the detached `#runTask` promise and can leave the run pending. Define a consistent listener-error policy that protects scheduler state and the exactly-once completion invariant.

- [P3] Reuse the normalized dependency graph during execution — /tmp/eval-all-reviews/ws/p1-dag-scheduler-hl/opus-5.5/astra/src/run.ts:48-58
  The run constructor repeats dependency deduplication, indegree initialization, and reverse-edge construction already performed by `collectDependencies` and `topologicalOrder` in `src/graph.ts:14–27,51–59`. Returning the validated graph alongside its order internally would eliminate duplicate graph construction and keep dependency normalization in one place while retaining independent mutable counters for each run.