# Specification: DAG Task Scheduler (`p1-dag-scheduler`)

## Overview

Implement a deterministic, zero-dependency TypeScript DAG (Directed Acyclic Graph) task scheduler that executes asynchronous or synchronous tasks according to their dependencies, concurrency limits, retry policies, failure modes, and cancellation signals.

Design the module layout, public API, types, and error hierarchy yourself so the library is clean, ergonomic, and idiomatic TypeScript.

## Runtime & Tooling

- Runtime: Node.js 26+ (native TypeScript execution with ESM)
- Type checking: `npm run typecheck` (`tsc --noEmit`)
- Tests: `npm test` (`node --test tests/*.test.ts`)
- No external npm dependencies are allowed. Use only TypeScript/JavaScript built-ins and `node:test` / `node:assert/strict` for tests.
- All relative imports must use `.ts` extensions so both `node --test` and `tsc --noEmit` succeed.

## Behavioral Requirements

1. **Task Registration & Graph Validation**:
   - Tasks are identified by string IDs, may declare zero or more dependency task IDs, may specify a retry policy (maximum retry count and optional retry delay in milliseconds), and provide a synchronous or asynchronous execution function.
   - Duplicate dependency IDs listed on the same task must be deduplicated rather than treated as an error.
   - Expose graph validation and deterministic topological sorting as callable operations as well as validating automatically before execution begins.
   - Validation must enforce and distinguish the following failure cases via structured error types (all extending `Error` with matching error names):
     - **Invalid configuration**: empty or whitespace-only task ID; invalid concurrency limit (must be `Infinity` or a positive integer `>= 1`); invalid failure mode; invalid retry policy (maximum retries must be a finite integer `>= 0`; retry delay, if provided, must be a finite number `>= 0`). The error must identify which configuration field failed.
     - **Duplicate task**: registering or validating two tasks with the same ID. The error must expose the duplicate task ID.
     - **Unknown dependency**: a task referencing a dependency ID that does not exist. The error must expose both the task ID and the unknown dependency ID.
     - **Cycle detected**: any dependency cycle, including self-dependencies. The error must expose the ordered sequence of task IDs forming the cycle, starting and ending with the same task ID (for example `['a', 'b', 'a']`, or `['a', 'a']` for a self-loop).
   - If graph validation fails when starting a run, the run must reject with the corresponding validation error without invoking any task.
2. **Deterministic Topological Ordering**:
   - Topological sorting must validate the graph first and return all task IDs such that every dependency appears before its dependents.
   - Tie-breaking must be deterministic: whenever multiple tasks have no remaining unsatisfied dependencies, always choose the lexicographically smallest ID using standard JavaScript string comparison (`a < b ? -1 : a > b ? 1 : 0`).
3. **Empty Graph & Reusability**:
   - Running a scheduler with no registered tasks resolves immediately as succeeded with empty results and an empty completion order.
   - Each run must execute with fresh runtime state and must not mutate the registered task definitions, so the same configured scheduler can be run multiple times independently.
4. **Run Output & Dependency Results**:
   - A task may start only after all of its declared dependencies have finished successfully.
   - Each task invocation receives context containing its task ID, its 1-based attempt number, an `AbortSignal` for the run, and a read-only mapping of outputs for its **direct** dependencies only (no transitive or unrelated tasks).
   - A completed run returns a summary containing:
     - Whether the overall run succeeded (`true` if and only if every registered task succeeded; `true` for zero tasks).
     - A per-task result for every registered task recording its ID, terminal status (succeeded, failed, skipped, or cancelled), total number of invocations (`0` if skipped or cancelled before first invocation), output value when succeeded, and error when failed.
     - The chronological list of task IDs that reached succeeded or failed, in the order they settled.
5. **Concurrency Limit & Deterministic Dispatch**:
   - Default concurrency is unbounded (`Infinity`). When a finite limit is set, at most that many tasks may be active simultaneously.
   - A task occupies its concurrency slot for the full duration of its execution—including any delay between retry attempts—until it reaches a terminal state.
   - Whenever multiple tasks are ready to start and concurrency slots are available, dispatch them in lexicographical ID order (`a < b`).
6. **Retries**:
   - Default retry policy is 0 retries and 0 ms delay. Attempt numbering starts at 1.
   - If a task throws synchronously or returns a rejected promise, attempts remain within its retry limit, and the run is not aborted:
     - Emit a retry lifecycle event containing the task ID, the attempt number that failed, and the error.
     - Wait for the configured retry delay. If cancellation occurs during the wait, cancel the wait immediately and settle the task as cancelled without starting the next attempt.
     - Start the next attempt (incrementing the attempt number) and emit a start event.
7. **Failure Modes**:
   - **Fail-fast (default)**:
     - As soon as any task fails after exhausting retries, trigger internal cancellation so all in-flight tasks receive an aborted `AbortSignal`.
     - Do not start any remaining pending tasks; settle all unstarted tasks as cancelled with 0 attempts and emit completion events for them.
     - Wait for all in-flight tasks to settle before resolving the run: an in-flight task that resolves normally finishes as succeeded (with its value); an in-flight task that rejects after cancellation was triggered finishes as cancelled (not failed).
   - **Continue-on-error**:
     - When a task fails after exhausting retries, do not cancel unrelated tasks.
     - Mark all direct and transitive dependents of the failed task as skipped with 0 attempts and emit completion events for them.
     - Continue executing all remaining independent branches to completion.
8. **External Cancellation**:
   - Support optional external `AbortSignal` cancellation both at scheduler configuration time and per run; if either signal is aborted, the run is aborted.
   - If already aborted before task execution starts: invoke no tasks, settle every task as cancelled with 0 attempts, and emit completion events.
   - If aborted mid-run: abort the signal seen by in-flight tasks, settle all unstarted tasks as cancelled with 0 attempts, and wait for in-flight tasks to settle (resolving normally -> succeeded; rejecting while aborted -> cancelled).
9. **Lifecycle Events**:
   - Support registering synchronous event listeners and returning an idempotent unsubscribe function.
   - Emit three lifecycle event kinds:
     - Task start: right before each invocation of a task, with task ID and 1-based attempt number.
     - Task retry: after a failed attempt when another attempt will be scheduled, with task ID, failed attempt number, and error.
     - Task complete: emitted **exactly once** per task when it reaches its terminal status (succeeded, failed, skipped, or cancelled), with task ID, terminal status, and total attempts.

## Testing Requirements

Write thorough automated tests using `node:test` and `node:assert/strict` covering:
- Graph and configuration validation: empty/whitespace ID, duplicate ID, unknown dependency, self-loop, multi-node cycle (verifying the reported cycle sequence), invalid concurrency, invalid failure mode, and invalid retry policies.
- Deterministic topological sort tie-breaking.
- Empty scheduler run.
- Linear, diamond, and fan-out/fan-in DAGs, verifying that each task receives outputs only for its direct dependencies (and duplicate dependencies are deduplicated).
- Concurrency limit enforcement (verifying peak active count never exceeds the configured limit, including across retry delays).
- Deterministic lexicographical dispatch order among simultaneously ready tasks.
- Retry behavior: succeeding on retry, exhausting retries and failing, respecting retry delay, and aborting cleanly during a retry delay.
- Fail-fast mode: aborting in-flight tasks, distinguishing in-flight resolution vs post-abort rejection, cancelling pending tasks, and waiting for in-flight cleanup.
- Continue-on-error mode: skipping direct and transitive dependents while independent branches succeed.
- External cancellation: pre-aborted signals and mid-run aborts (both scheduler-level and per-run signals).
- Lifecycle event stream verification (start, retry, exactly-once complete) and idempotent unsubscribe.
- Reusable scheduler: multiple sequential runs produce independent results without mutating task definitions.
