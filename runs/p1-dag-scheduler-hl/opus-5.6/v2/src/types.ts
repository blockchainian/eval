export interface RetryPolicy {
  /** Retries allowed after the initial attempt: a finite integer >= 0. */
  readonly maxRetries: number;
  /** Wait before each retry: a finite number >= 0. Defaults to 0. */
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  /** 1-based attempt number. */
  readonly attempt: number;
  /** Aborted when the run is cancelled. */
  readonly signal: AbortSignal;
  /** Frozen outputs of the direct dependencies, keyed by task ID. */
  readonly dependencyOutputs: Readonly<Record<string, unknown>>;
}

export interface TaskDefinition {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  /** May return its output directly or as a promise. */
  readonly run: (context: TaskContext) => unknown;
}

export type FailureMode = 'fail-fast' | 'continue-on-error';

export interface SchedulerOptions {
  /** Maximum number of active tasks: `Infinity` (default) or an integer >= 1. */
  readonly concurrency?: number;
  /** Defaults to `fail-fast`. */
  readonly failureMode?: FailureMode;
  /** Cancels every run of the scheduler. */
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  /** Cancels this run only. */
  readonly signal?: AbortSignal;
}

export type TaskOutcome =
  | { readonly taskId: string; readonly status: 'succeeded'; readonly attempts: number; readonly output: unknown }
  | { readonly taskId: string; readonly status: 'failed'; readonly attempts: number; readonly error: unknown }
  | { readonly taskId: string; readonly status: 'skipped' | 'cancelled'; readonly attempts: number };

export type TaskStatus = TaskOutcome['status'];

export interface ExecutionSummary {
  /** True if and only if every task succeeded. */
  readonly success: boolean;
  /** Outcome of every task by ID, in topological order. */
  readonly outcomes: ReadonlyMap<string, TaskOutcome>;
  /** IDs of succeeded and failed tasks, in the order they finished. */
  readonly completionOrder: readonly string[];
}

export type LifecycleEvent =
  | { readonly type: 'start'; readonly taskId: string; readonly attempt: number }
  | { readonly type: 'retry'; readonly taskId: string; readonly attempt: number; readonly error: unknown }
  | { readonly type: 'complete'; readonly taskId: string; readonly status: TaskStatus; readonly attempts: number };

/** Called synchronously as events occur; an exception it throws is ignored. */
export type LifecycleListener = (event: LifecycleEvent) => void;
