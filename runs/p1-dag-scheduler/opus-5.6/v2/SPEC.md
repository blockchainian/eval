# Specification: DAG Task Scheduler (`p1-dag-scheduler`)

## Overview

Implement a deterministic, zero-dependency TypeScript DAG (Directed Acyclic Graph) task scheduler that executes asynchronous or synchronous tasks according to their dependencies, concurrency limits, retry policies, failure modes, and cancellation signals.

## Runtime & Tooling

- Runtime: Node.js 26+ (native TypeScript execution with ESM)
- Type checking: `npm run typecheck` (`tsc --noEmit`)
- Tests: `npm test` (`node --test tests/*.test.ts`)
- No external npm dependencies are allowed. Use only TypeScript/JavaScript built-ins and `node:test` / `node:assert/strict` for tests.
- All relative imports must use `.ts` extensions (e.g., `import { DagScheduler } from './scheduler.ts';`) so both `node --test` and `tsc --noEmit` succeed.

## Directory Structure

```
p1-dag-scheduler/
├── package.json
├── tsconfig.json
├── types/
│   └── node-test.d.ts
├── src/
│   ├── index.ts          # Barrel re-export of all public symbols
│   ├── errors.ts         # Error hierarchy
│   ├── types.ts          # Public type & interface definitions
│   ├── graph.ts          # Graph validation & deterministic topological sort
│   └── scheduler.ts      # DagScheduler implementation
└── tests/
    └── scheduler.test.ts # Comprehensive unit and integration tests
```

## Public API

### `src/errors.ts`

All custom errors extend `Error` and set `this.name` to their exact class name.

1. `export class SchedulerError extends Error`
   - `constructor(message: string)`
2. `export class DuplicateTaskError extends SchedulerError`
   - `readonly taskId: string`
   - `constructor(taskId: string)`
3. `export class UnknownDependencyError extends SchedulerError`
   - `readonly taskId: string`
   - `readonly dependencyId: string`
   - `constructor(taskId: string, dependencyId: string)`
4. `export class CycleDetectedError extends SchedulerError`
   - `readonly cycle: readonly string[]`
   - `constructor(cycle: readonly string[])`
   - `cycle` must be an ordered sequence of task IDs forming the cycle, starting and ending with the same task ID (for example `['a', 'b', 'a']` or `['a', 'a']` for a self-loop).
5. `export class InvalidConfigError extends SchedulerError`
   - `readonly field: string`
   - `constructor(field: string, message: string)`

### `src/types.ts`

```ts
export type FailureMode = 'fail-fast' | 'continue-on-error';

export type TaskStatus =
  | 'pending'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'skipped'
  | 'cancelled';

export type TerminalTaskStatus = Exclude<TaskStatus, 'pending' | 'running'>;

export interface RetryPolicy {
  readonly maxRetries: number;
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly results: ReadonlyMap<string, unknown>;
}

export interface TaskDefinition<T = unknown> {
  readonly id: string;
  readonly deps?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: (ctx: TaskContext) => Promise<T> | T;
}

export interface SchedulerOptions {
  readonly concurrency?: number;
  readonly failureMode?: FailureMode;
  readonly signal?: AbortSignal;
}

export interface TaskResult<T = unknown> {
  readonly id: string;
  readonly status: TerminalTaskStatus;
  readonly attempts: number;
  readonly value?: T;
  readonly error?: unknown;
}

export type RunEvent =
  | { readonly type: 'task:start'; readonly taskId: string; readonly attempt: number }
  | { readonly type: 'task:retry'; readonly taskId: string; readonly attempt: number; readonly error: unknown }
  | {
      readonly type: 'task:complete';
      readonly taskId: string;
      readonly status: TerminalTaskStatus;
      readonly attempts: number;
    };

export interface RunSummary {
  readonly succeeded: boolean;
  readonly results: ReadonlyMap<string, TaskResult>;
  readonly order: readonly string[];
}
```

### `src/graph.ts`

1. `export function validateGraph(tasks: readonly TaskDefinition[]): void`
   - Validates every task in order:
     - `task.id` must be a non-empty string after `.trim()`; otherwise throw `InvalidConfigError('id', ...)`.
     - Duplicate `task.id` throws `DuplicateTaskError(task.id)`.
     - If `task.retry` is provided:
       - `maxRetries` must be a finite integer `>= 0`; otherwise throw `InvalidConfigError('retry', ...)`.
       - If `delayMs` is provided, it must be a finite number `>= 0`; otherwise throw `InvalidConfigError('retry', ...)`.
   - Validates every dependency `depId` in `task.deps ?? []`:
     - If `depId` is not a registered task ID, throw `UnknownDependencyError(task.id, depId)`.
   - Validates acyclicity:
     - If any cycle exists (including a self-dependency `a -> a`), throw `CycleDetectedError(cycle)`.
2. `export function topologicalSort(tasks: readonly TaskDefinition[]): string[]`
   - Calls `validateGraph(tasks)`.
   - Returns all task IDs in a valid topological order where every dependency appears before its dependents.
   - Tie-breaking must be deterministic: whenever multiple tasks have in-degree 0, always pick the lexicographically smallest ID (using standard JS string comparison `a < b ? -1 : a > b ? 1 : 0`).

### `src/scheduler.ts`

`export class DagScheduler`

1. `constructor(options?: SchedulerOptions)`
   - Defaults: `concurrency = Infinity`, `failureMode = 'fail-fast'`, `signal = undefined`.
   - Validation: if `concurrency` is provided, it must be `Infinity` or a positive integer (`Number.isInteger(concurrency) && concurrency >= 1`). Otherwise throw `InvalidConfigError('concurrency', ...)`.
   - If `failureMode` is provided and not `'fail-fast'` or `'continue-on-error'`, throw `InvalidConfigError('failureMode', ...)`.
2. `addTask<T>(task: TaskDefinition<T>): this`
   - Validates `task.id` (non-empty after `.trim()`, else `InvalidConfigError('id', ...)`).
   - Throws `DuplicateTaskError(task.id)` if a task with the same ID was already added.
   - Validates `task.retry` if present (same rules as `validateGraph`, else `InvalidConfigError('retry', ...)`).
   - Deduplicates `task.deps` if the same dependency ID appears multiple times in `deps` (preserving presence).
   - Returns `this` for chaining.
3. `onEvent(listener: (event: RunEvent) => void): () => void`
   - Registers an event listener called synchronously when events are emitted.
   - Returns an idempotent unsubscribe function that removes the listener.
4. `validate(): void`
   - Validates the currently registered tasks via `validateGraph`.
5. `run(signal?: AbortSignal): Promise<RunSummary>`
   - Validates the graph first (`validate()`). If validation fails, the returned promise rejects with the corresponding `SchedulerError` without executing any task.
   - Each call to `run()` executes with fresh runtime state and does not mutate the registered task definitions.
   - Returns `RunSummary`:
     - `succeeded`: `true` if and only if every registered task finished with status `'succeeded'` (for 0 tasks, `succeeded` is `true`).
     - `results`: `ReadonlyMap<string, TaskResult>` containing an entry for every registered task.
     - `order`: array of task IDs that reached `'succeeded'` or `'failed'`, in the chronological order in which they settled.

### `src/index.ts`

Re-exports all public symbols from `./errors.ts`, `./types.ts`, `./graph.ts`, and `./scheduler.ts`.

## Behavioral Requirements

1. **Empty Graph**: `run()` on a scheduler with no tasks resolves immediately to `{ succeeded: true, results: new Map(), order: [] }`.
2. **Dependency Resolution & `ctx.results`**:
   - A task may start only after all of its `deps` have finished with status `'succeeded'`.
   - `ctx.results` passed to `task.run(ctx)` contains entries for all direct dependencies listed in `task.deps` (mapping `depId -> depValue`), and no unrelated tasks.
3. **Concurrency & Deterministic Dispatch**:
   - At most `concurrency` tasks may be actively running at the same time (including tasks waiting between retry attempts or only executing `run()`? A task occupies a concurrency slot for the full duration of its execution including retry delays until it reaches a terminal state).
   - Whenever multiple tasks are ready to start and slots are available, start them in lexicographical `id` order (`a < b`).
4. **Retries**:
   - `attempt` starts at `1`.
   - If `run(ctx)` throws or rejects and `attempt <= maxRetries` and execution is not aborted:
     - Emit `{ type: 'task:retry', taskId, attempt, error }`.
     - Wait `delayMs` (default `0`). If the abort signal fires during the wait, cancel the wait immediately and settle the task as `'cancelled'` without starting the next attempt.
     - Start the next attempt with `attempt + 1`, emitting `task:start`.
   - `TaskResult.attempts` equals the total number of times `run(ctx)` was invoked (`0` if skipped or cancelled before first invocation).
5. **Failure Modes**:
   - **`'fail-fast'` (default)**:
     - As soon as any task fails (after exhausting retries), abort the run's internal `AbortController` so all in-flight tasks receive `ctx.signal.aborted === true`.
     - Do not start any new pending tasks; settle all unstarted tasks as `'cancelled'` (`attempts: 0`) and emit `task:complete` with `status: 'cancelled'`.
     - Wait for all in-flight tasks to settle before resolving `run()`:
       - If an in-flight task resolves normally, its status is `'succeeded'` (with `value`).
       - If an in-flight task rejects after the internal abort was triggered, its status is `'cancelled'` (not `'failed'`).
   - **`'continue-on-error'`**:
     - When a task fails (after exhausting retries), do not abort unrelated tasks.
     - Mark all direct and transitive dependents of the failed task as `'skipped'` (`attempts: 0`) and emit `task:complete` with `status: 'skipped'`.
     - Continue running all remaining independent tasks to completion.
6. **External Cancellation**:
   - Effective abort signal combines `options.signal` (from constructor) and `signal` (from `run(signal)`). If either is aborted, the run is aborted.
   - If already aborted before `run()` begins executing tasks: no `run()` is invoked, every task settles as `'cancelled'` (`attempts: 0`), emitting `task:complete` (`status: 'cancelled'`).
   - If aborted mid-run: abort `ctx.signal` for in-flight tasks, settle unstarted tasks as `'cancelled'` (`attempts: 0`), wait for in-flight tasks to settle (resolving -> `'succeeded'`, rejecting while aborted -> `'cancelled'`).
7. **Events**:
   - `task:start` is emitted right before each invocation of `task.run(ctx)`.
   - `task:retry` is emitted after a failed attempt when a retry will occur.
   - `task:complete` is emitted exactly once per task when it reaches its terminal status (`succeeded`, `failed`, `skipped`, `cancelled`).

## Testing Requirements

Write thorough tests in `tests/scheduler.test.ts` covering:
- Graph validation: empty ID, duplicate ID, unknown dependency, self-loop, multi-node cycle (verifying `cycle` content), invalid concurrency, invalid retry policy.
- Deterministic `topologicalSort` tie-breaking.
- Empty scheduler run.
- Linear, diamond, and fan-out/fan-in DAGs with `ctx.results` verification (only direct deps passed).
- Concurrency limit enforcement (verifying peak active count never exceeds `concurrency`).
- Deterministic dispatch order among ready tasks.
- Retry behavior: succeeds on retry, exhausts retries and fails, retry delay respected, abort during retry delay cancels cleanly.
- `fail-fast` mode: aborts in-flight tasks, cancels pending tasks, waits for in-flight cleanup.
- `continue-on-error` mode: skips direct and transitive dependents while independent branches succeed.
- External cancellation: pre-aborted signal and mid-run abort (both constructor signal and `run(signal)`).
- Event stream verification (`task:start`, `task:retry`, `task:complete`) and `onEvent` unsubscribe.
- Reusable `DagScheduler`: calling `run()` multiple times produces independent runs.
