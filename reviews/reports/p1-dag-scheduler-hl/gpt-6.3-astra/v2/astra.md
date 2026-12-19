`npm run typecheck` passed, and `npm test` passed all 28 tests across 10 suites. However, mixed synchronous successes and failures can produce an incorrect chronological completion order. COUNTS: H=1 M=0 L=0

Review comment:

- [P1] Preserve completion order for synchronous task outcomes — src/execute.ts:48-49
  With two independent tasks at default concurrency, if `a` synchronously returns a value and `b` synchronously throws, the unconditional `await` defers recording `a`'s success to a microtask while `b`'s failure is recorded immediately. Consequently, both completion notifications and `completionOrder` report `['b', 'a']` despite `a` having finished first. Handle synchronous returns without suspending execution so that synchronous successes and failures preserve chronological completion order as required by SPEC.md:38 and SPEC.md:60–64.
