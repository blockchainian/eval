Type checking passed, and all 28 tests across 10 suites passed with 0 failures, cancellations, or skips. However, mixed synchronous successes and failures can produce an incorrect chronological completion order.

Review comment:

- [P2] Preserve completion order for synchronous task outcomes — src/execute.ts:48-48
  With default concurrency, if task `a` returns a plain value and task `b` throws synchronously, the unconditional `await` defers recording `a`'s success while `b`'s failure is recorded immediately. Consequently, both completion notifications and `completionOrder` report `['b', 'a']`, although `a` finished before `b` was invoked. Handle synchronous return values without deferring their terminal transition, and add a regression test for mixed synchronous successes and failures to preserve the chronological ordering required by SPEC.md:38.
