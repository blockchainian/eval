A synchronous start subscriber can cancel the run before invocation, but the scheduler still calls the task. `npm run typecheck && npm test` exited 0: typecheck passed, and 25 tests passed with 0 failures, cancellations, or skips.

Full review comments:

- [P2] Recheck cancellation before invoking the task — /tmp/review-v1/ws/p1-dag-scheduler-hl/gpt-6.2-sol/src/execution.ts:69-75
  A synchronous `start` subscriber can abort the run before the task function is called. The scheduler has already checked cancellation and incremented the attempt count, so it still invokes the task and can report success even though cancellation preceded its first invocation. Recheck cancellation after notifying subscribers and count the attempt only if the task is actually invoked, as required by [SPEC.md:55–62](SPEC.md#L55-L62).

- [P3] Make the fail-fast test detect premature run completion — /tmp/review-v1/ws/p1-dag-scheduler-hl/gpt-6.2-sol/tests/cancellation.test.ts:60-66
  The queued-task cancellation event can resume the test before the `.then` callback sets `finished`, even if the scheduler returns immediately after cancelling queued tasks. Releasing the in-flight tasks at that point lets them update the shared results before the final assertions, so the test can pass without verifying the wait required by [SPEC.md:76](SPEC.md#L76). Assert that both in-flight completion events have already fired when the run promise fulfills.