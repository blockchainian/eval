export type FailureMode = 'fail-fast' | 'continue-on-error';

export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export interface RetryPolicy {
  /** Retries allowed after the initial attempt. */
  readonly maxRetryCount: number;
  /** Wait before each retry. Defaults to 0. */
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  /** Starts at 1. */
  readonly attemptNumber: number;
  /** Aborted when the run is cancelled. */
  readonly signal: AbortSignal;
  /** Frozen, prototype-less record holding the outputs of direct dependencies only. */
  readonly dependencyOutputs: Readonly<Record<string, unknown>>;
}

export interface TaskDefinition {
  readonly id: string;
  readonly dependencyIds?: readonly string[];
  readonly retryPolicy?: RetryPolicy;
  /** May return its output directly or as a promise. */
  run(context: TaskContext): unknown;
}

export interface TaskSchedulerOptions {
  /** `Infinity` (the default) or a positive integer. */
  readonly concurrencyLimit?: number;
  /** Defaults to `fail-fast`. */
  readonly failureMode?: FailureMode;
  /** Cancels every run of the scheduler. */
  readonly signal?: AbortSignal;
}

export interface TaskRunOptions {
  /** Cancels this run only. */
  readonly signal?: AbortSignal;
}

interface TaskOutcomeBase {
  readonly taskId: string;
  /** Number of times the task function was invoked. */
  readonly attemptCount: number;
}

export type TaskOutcome =
  | (TaskOutcomeBase & { readonly status: 'succeeded'; readonly output: unknown })
  | (TaskOutcomeBase & { readonly status: 'failed'; readonly error: unknown })
  | (TaskOutcomeBase & { readonly status: 'skipped' | 'cancelled' });

export interface TaskRunSummary {
  /** True only when every task succeeded. */
  readonly isSuccessful: boolean;
  /** Outcomes keyed by task ID, in topological order. */
  readonly outcomeByTaskId: ReadonlyMap<string, TaskOutcome>;
  /** IDs of succeeded and failed tasks, in the order they finished. */
  readonly completedTaskIds: readonly string[];
}

export type TaskLifecycleEvent =
  | { readonly type: 'task-start'; readonly taskId: string; readonly attemptNumber: number }
  | {
      readonly type: 'task-retry';
      readonly taskId: string;
      readonly failedAttemptNumber: number;
      readonly error: unknown;
    }
  | {
      readonly type: 'task-completion';
      readonly taskId: string;
      readonly status: TaskStatus;
      readonly attemptCount: number;
    };

export type TaskLifecycleListener = (event: TaskLifecycleEvent) => void;
