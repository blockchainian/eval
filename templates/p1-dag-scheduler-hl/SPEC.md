# Specification: DAG Task Scheduler (`p1-dag-scheduler`)

## Overview

Implement a deterministic, zero-dependency TypeScript DAG (Directed Acyclic Graph) task scheduler that runs synchronous or asynchronous tasks according to their dependencies, concurrency limits, retry policies, failure modes, and cancellation signals.

## Runtime & Tooling

- Runtime: Node.js 26+ (native TypeScript execution with ESM).
- Type checking: `npm run typecheck` (`tsc --noEmit`).
- Tests: `npm test` (`node --test tests/*.test.ts`).
- No external npm dependencies are allowed. Use only TypeScript/JavaScript built-ins and `node:test` / `node:assert/strict` for tests.
- Relative imports must include `.ts` extensions so both `node --test` and `tsc --noEmit` succeed.

## Behavioral Requirements

1. **Task Graphs & Validation**:
   - Each task has a non-empty string identifier (must not be empty or whitespace-only), optional dependency task identifiers, an optional retry policy (maximum retry count as a finite integer `>= 0`, and optional delay in milliseconds as a finite number `>= 0`), and a synchronous or asynchronous task function.
   - Repeated identical dependency identifiers on the same task are treated as a single dependency.
   - Validation must reject and clearly distinguish:
     - Invalid configuration (empty/whitespace task ID, invalid concurrency limit—must be `Infinity` or a positive integer `>= 1`, invalid failure mode, or invalid retry policy), identifying which setting is invalid.
     - Duplicate task identifiers, identifying the duplicated task ID.
     - Unknown dependencies, identifying both the task ID and the missing dependency ID.
     - Dependency cycles (including self-dependencies), reporting an ordered sequence of task IDs forming the cycle that starts and ends with the same task ID (for example `['a', 'b', 'a']` or `['a', 'a']`).
   - Running an invalid graph must fail with the validation error before executing any task, even if cancellation has already been requested.
2. **Deterministic Topological Ordering**:
   - Support validating a task graph and computing a deterministic topological order where every dependency appears before its dependents.
   - Whenever multiple tasks have no remaining unsatisfied dependencies, break ties by choosing the lexicographically smallest task ID under standard JavaScript string comparison.
3. **Empty Graphs & Reusability**:
   - Executing an empty task graph succeeds immediately with empty results and an empty completion order.
   - Running the same configured task graph multiple times must produce independent executions without mutating the original task definitions.
4. **Dependency Outputs & Execution Summary**:
   - A task may start only after all of its declared dependencies have succeeded.
   - When a task runs, it has access to its own task ID, its 1-based attempt number, a cancellation signal for the run, and a read-only view of outputs for its **direct** dependencies only (excluding transitive and unrelated tasks).
   - A completed execution reports:
     - Overall success (`true` if and only if every task succeeded; `true` for zero tasks).
     - Each task's final outcome: task ID, terminal status (succeeded, failed, skipped, or cancelled), total invocation count (`0` if never invoked), output value on success, and error on failure.
     - The chronological order of task IDs that reached succeeded or failed.
5. **Concurrency Limit & Deterministic Dispatch**:
   - Default concurrency is unbounded (`Infinity`). When a finite limit is configured, at most that many tasks may be active at once.
   - A task counts against the concurrency limit for its entire execution—including any wait between retries—until it reaches a terminal status.
   - Whenever multiple tasks are ready to start and capacity is available, start them in standard lexicographical ID order.
6. **Retries**:
   - Default retry policy is 0 retries and 0 ms delay; omitting the delay in a retry policy defaults to 0 ms.
   - Attempt numbering starts at 1. A task may be retried up to its configured maximum retry count after the initial attempt.
   - If a task throws synchronously or rejects while retries remain and the run is not cancelled, emit a retry notification, wait the configured delay (aborting the wait immediately and cancelling the task if cancellation occurs during the delay), and run the next attempt.
7. **Failure Modes**:
   - **Fail-fast (default)**:
     - As soon as any task fails after exhausting retries, cancel the run so in-flight tasks observe cancellation.
     - Do not start any remaining unstarted tasks; settle them as cancelled with 0 attempts.
     - Wait for all in-flight tasks to finish before the run completes: an in-flight task that resolves normally ends as succeeded; an in-flight task that rejects after cancellation was triggered ends as cancelled rather than failed.
   - **Continue-on-error**:
     - When a task fails after exhausting retries, do not cancel unrelated tasks.
     - Mark all direct and transitive dependents of the failed task as skipped with 0 attempts, and continue running independent branches to completion.
8. **External Cancellation**:
   - Support optional external cancellation both at configuration time and per run; aborting either cancels the run.
   - If already cancelled before execution starts: invoke no tasks and settle every task as cancelled with 0 attempts.
   - If cancelled mid-run: notify in-flight tasks, settle all unstarted tasks as cancelled with 0 attempts, and wait for in-flight tasks to finish (normal resolution -> succeeded; rejection while cancelled -> cancelled).
9. **Lifecycle Notifications**:
   - Support subscribing to lifecycle notifications (delivered synchronously as events occur) and unsubscribing idempotently.
   - Notify on:
     - Task start (before each invocation, with task ID and 1-based attempt number).
     - Task retry (after a failed attempt that will be retried, with task ID, failed attempt number, and error).
     - Task completion (emitted **exactly once** per task upon reaching its terminal status, with task ID, terminal status, and total attempts).

## Testing Requirements

Write thorough automated tests using `node:test` and `node:assert/strict` covering:
- Validation errors: empty/whitespace ID, duplicate ID, unknown dependency, self-loop, multi-node cycle (verifying the reported cycle sequence), invalid concurrency, invalid failure mode, and invalid retry policy.
- Deterministic topological ordering with tie-breaking.
- Empty task graph execution.
- Linear, diamond, and fan-out/fan-in graphs verifying direct-only dependency outputs and duplicate dependency deduplication.
- Concurrency limit enforcement (peak active tasks never exceeds the limit, including during retry delays).
- Deterministic dispatch order among ready tasks.
- Retries: succeeding on retry, exhausting retries and failing, respecting retry delay, and cancelling during a retry delay.
- Fail-fast mode: signalling in-flight tasks, handling in-flight resolution vs post-cancel rejection, cancelling unstarted tasks, and waiting for in-flight tasks to settle.
- Continue-on-error mode: skipping direct and transitive dependents while independent branches succeed.
- External cancellation: pre-aborted and mid-run cancellation (both scheduler-level and per-run).
- Lifecycle notifications (start, retry, completion) and unsubscribing.
- Reusability across multiple independent runs.
