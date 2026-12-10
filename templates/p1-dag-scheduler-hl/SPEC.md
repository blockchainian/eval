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

1. **Task Registration, Validation Timing & Error Hierarchy**:
   - Tasks are identified by string IDs, may declare zero or more dependency task IDs, may specify a retry policy (maximum retry count and optional retry delay in milliseconds), and provide a synchronous or asynchronous execution function.
   - Tasks may be registered in any order, including before their dependencies have been registered. Duplicate dependency IDs on a registered task must be deduplicated rather than treated as an error.
   - All custom scheduler errors must inherit from a common base scheduler error class (which extends `Error`) and set `this.name` to their exact class name.
   - Validation must distinguish four specific error types:
     - **Invalid configuration**: empty or whitespace-only task ID; invalid concurrency limit (must be `Infinity` or a positive integer `>= 1`); invalid failure mode; invalid retry policy (maximum retries must be a finite integer `>= 0`; retry delay, if provided, must be a finite number `>= 0`). The error must identify which configuration field failed.
     - **Duplicate task**: two tasks with the same ID. The error must expose the duplicate task ID.
     - **Unknown dependency**: a task referencing a dependency ID that does not exist. The error must expose both the task ID and the unknown dependency ID.
     - **Cycle detected**: any dependency cycle, including self-dependencies. The error must expose the ordered sequence of task IDs forming the cycle, starting and ending with the same task ID (for example `['a', 'b', 'a']`, or `['a', 'a']` for a self-loop).
   - **Validation timing and precedence**:
     - Configuration options (concurrency, failure mode) are validated eagerly when constructing a scheduler.
     - Per-task properties (task ID, duplicate task ID, retry policy) are validated eagerly when registering a task.
     - Whole-graph validation (available standalone as well as invoked automatically at the start of every run) checks every task in order (ID, duplicate ID, retry policy), then checks that every declared dependency exists, and finally checks for cycles.
     - Starting a run always validates the graph first—even if a cancellation signal is already aborted—and rejects with the corresponding scheduler error without invoking any task.
2. **Deterministic Topological Ordering**:
   - Provide standalone deterministic topological sorting that validates the graph first and returns all task IDs such that every dependency appears before its dependents.
   - Tie-breaking must be deterministic: whenever multiple tasks have no remaining unsatisfied dependencies, always choose the lexicographically smallest ID using standard JavaScript string comparison (`a < b ? -1 : a > b ? 1 : 0`).
3. **Empty Graph & Reusability**:
   - Running a scheduler with no registered tasks resolves immediately as succeeded with empty results and an empty completion order.
   - Each run executes with fresh runtime state and must not mutate the registered task definitions, so calling run multiple times on the same scheduler produces independent runs.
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
   - Default retry policy is `0` retries and `0` ms delay; if a custom retry policy omits the delay, it defaults to `0` ms.
   - Attempt numbering starts at `1`. A task with maximum retries `N` may be retried up to `N` times after the initial attempt (up to `N + 1` total invocations).
   - If a task throws synchronously or returns a rejected promise, attempts remain within its retry limit (`attempt <= maxRetries`), and the run is not aborted:
     - Emit a retry lifecycle event containing the task ID, the attempt number that failed, and the error.
     - Wait for the configured retry delay. If cancellation occurs during the wait, cancel the wait immediately and settle the task as cancelled without starting the next attempt.
     - Start the next attempt (`attempt + 1`), emitting a start event.
7. **Failure Modes**:
   - **Fail-fast (default)**:
     - As soon as any task fails after exhausting retries, trigger internal cancellation so all in-flight tasks receive an aborted `AbortSignal`.
     - Do not start any remaining pending tasks; settle all unstarted tasks as cancelled with `0` attempts and emit completion events for them.
     - Wait for all in-flight tasks to settle before resolving the run: an in-flight task that resolves normally finishes as succeeded (with its value); an in-flight task that rejects after cancellation was triggered finishes as cancelled (not failed).
   - **Continue-on-error**:
     - When a task fails after exhausting retries, do not cancel unrelated tasks.
     - Mark all direct and transitive dependents of the failed task as skipped with `0` attempts and emit completion events for them.
     - Continue executing all remaining independent branches to completion.
8. **External Cancellation**:
   - Support optional external `AbortSignal` cancellation both at scheduler configuration time and per run; if either signal is aborted, the run is aborted.
   - If already aborted before task execution starts: invoke no tasks, settle every task as cancelled with `0` attempts, and emit completion events.
   - If aborted mid-run: abort the signal seen by in-flight tasks, settle all unstarted tasks as cancelled with `0` attempts, and wait for in-flight tasks to settle (resolving normally -> succeeded; rejecting while aborted -> cancelled).
9. **Lifecycle Events**:
   - Support registering event listeners that are called **synchronously** whenever events are emitted, returning an idempotent unsubscribe function that removes the listener.
   - Emit three lifecycle event kinds:
     - Task start: right before each invocation of a task, with task ID and 1-based attempt number.
     - Task retry: after a failed attempt when a retry will occur, with task ID, failed attempt number, and error.
     - Task complete: emitted **exactly once** per task when it reaches its terminal status (succeeded, failed, skipped, or cancelled), with task ID, terminal status, and total attempts.

## Testing Requirements

Write thorough automated tests using `node:test` and `node:assert/strict` covering:
- Graph validation: empty ID, duplicate ID, unknown dependency, self-loop, multi-node cycle (verifying the reported cycle content), invalid concurrency, and invalid retry policy.
- Deterministic topological sort tie-breaking.
- Empty scheduler run.
- Linear, diamond, and fan-out/fan-in DAGs verifying that only direct dependency outputs are passed to each task.
- Concurrency limit enforcement (verifying peak active count never exceeds the configured limit).
- Deterministic dispatch order among ready tasks.
- Retry behavior: succeeds on retry, exhausts retries and fails, retry delay respected, and abort during retry delay cancels cleanly.
- Fail-fast mode: aborts in-flight tasks, cancels pending tasks, and waits for in-flight cleanup.
- Continue-on-error mode: skips direct and transitive dependents while independent branches succeed.
- External cancellation: pre-aborted signal and mid-run abort (both scheduler-level and per-run signals).
- Event stream verification (start, retry, complete) and listener unsubscribe.
- Reusable scheduler: multiple runs produce independent results.
