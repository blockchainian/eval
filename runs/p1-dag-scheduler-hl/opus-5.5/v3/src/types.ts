export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export type FailureMode = 'fail-fast' | 'continue-on-error';

export interface RetryPolicy {
  /** Number of retries allowed after the initial attempt; a finite integer >= 0. */
  readonly maxRetries: number;
  /** Delay before each retry in milliseconds; a finite number >= 0. Defaults to 0. */
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  /** 1-based attempt number. */
  readonly attempt: number;
  /** Aborted when the run is cancelled. */
  readonly signal: AbortSignal;
  /** Outputs of the task's direct dependencies, keyed by dependency ID. */
  readonly dependencies: Readonly<Record<string, unknown>>;
}

export type TaskFunction = (context: TaskContext) => unknown;

export interface TaskDefinition {
  readonly id: string;
  readonly dependsOn?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: TaskFunction;
}

export interface SchedulerOptions {
  /** Maximum number of active tasks; Infinity or an integer >= 1. Defaults to Infinity. */
  readonly concurrency?: number;
  /** Defaults to 'fail-fast'. */
  readonly failureMode?: FailureMode;
  /** Aborting it cancels every run of the scheduler. */
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  /** Aborting it cancels this run. */
  readonly signal?: AbortSignal;
}

export type TaskResult =
  | { readonly taskId: string; readonly status: 'succeeded'; readonly attempts: number; readonly output: unknown }
  | { readonly taskId: string; readonly status: 'failed'; readonly attempts: number; readonly error: unknown }
  | { readonly taskId: string; readonly status: 'skipped' | 'cancelled'; readonly attempts: number };

export interface RunResult {
  /** True if and only if every task succeeded; true for an empty graph. */
  readonly success: boolean;
  /** Final outcome of every task, in topological order. */
  readonly results: ReadonlyMap<string, TaskResult>;
  /** Task IDs in the order they reached 'succeeded' or 'failed'. */
  readonly completionOrder: readonly string[];
}

export type SchedulerEvent =
  | { readonly type: 'taskStart'; readonly taskId: string; readonly attempt: number }
  | { readonly type: 'taskRetry'; readonly taskId: string; readonly attempt: number; readonly error: unknown }
  | { readonly type: 'taskComplete'; readonly taskId: string; readonly status: TaskStatus; readonly attempts: number };

export type SchedulerListener = (event: SchedulerEvent) => void;
