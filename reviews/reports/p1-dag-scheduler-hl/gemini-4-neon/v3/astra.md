`npm run typecheck` passed and `npm test` passed all 56 tests across 16 suites. However, mixed synchronous successes and failures can produce incorrect chronological completion ordering. The executor also contains avoidable quadratic scheduling operations and an observer-error handling gap.

Full review comments:

- [P1] Settle synchronous successes before dispatching subsequent tasks — src/executor.ts:345-348
  With two independent tasks where `a` returns a value synchronously and `b` throws synchronously, the unconditional `await` defers settlement of `a` to a microtask, while `b` settles immediately. This produces `completionOrder: ['b', 'a']` and delivers the failure notification before the earlier successful completion. Handle synchronous return values without suspending so completion order and lifecycle notifications reflect the actual chronology required by SPEC.md §§4 and 9.

- [P2] Avoid rescanning the entire graph for each failed task — src/executor.ts:282-286
  In continue-on-error mode, every failure scans the complete topological order, even when the failed task has no dependents. Consequently, a batch of N independent failing tasks performs quadratic work. Shared downstream branches are also traversed repeatedly despite already being skipped. Traverse only affected dependents and stop at already-settled nodes so failure propagation scales with the affected graph rather than the number of failures times the graph size.

- [P2] Reuse the min-heap for execution-time ready tasks — src/executor.ts:45-47
  The executor implements a second ordered queue using binary-search insertion followed by `splice`, and removes tasks with `shift` at line 441. Both operations can move a linear number of elements, making dispatch quadratic on wide graphs. The min-heap already implemented in `src/graph.ts:164-229` provides the same lexicographical selection with logarithmic operations. Share that implementation to avoid both the performance regression and duplicated scheduling logic.

- [P3] Prevent listener exceptions from stranding executions — src/events.ts:27-30
  If a synchronous lifecycle listener throws, the exception escapes `emit` into `runTask`, whose promise is discarded at `src/executor.ts:455`. For example, throwing during a start notification leaves `activeCount` incremented and the execution promise pending, alongside an unhandled rejection. Although SPEC.md does not prescribe listener-error handling, explicitly propagating or isolating these exceptions would prevent an observer failure from permanently stranding the scheduler.
