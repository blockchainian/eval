export interface RetryPolicy {
  /** Retries allowed after the initial attempt. */
  readonly maxRetries: number;
  /** Wait before each retry. Defaults to 0. */
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  /** Starts at 1. */
  readonly attempt: number;
  /** Aborted when the run is cancelled. */
  readonly signal: AbortSignal;
  /** Outputs of the direct dependencies, keyed by task ID. Frozen. */
  readonly dependencyOutputs: Readonly<Record<string, unknown>>;
}

export interface TaskDefinition {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  /** Does the work, returning the output or a promise of it. */
  readonly run: (context: TaskContext) => unknown;
}

export type FailureMode = 'fail-fast' | 'continue-on-error';

export interface SchedulerOptions {
  /** Maximum number of active tasks. Defaults to Infinity. */
  readonly concurrency?: number;
  /** Defaults to 'fail-fast'. */
  readonly failureMode?: FailureMode;
  /** Cancels every run of the scheduler. */
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  /** Cancels this run only. */
  readonly signal?: AbortSignal;
}

export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

interface TaskOutcomeBase {
  readonly taskId: string;
  readonly status: TaskStatus;
  /** Number of times the task function was invoked. */
  readonly attempts: number;
}

export interface SucceededTaskOutcome extends TaskOutcomeBase {
  readonly status: 'succeeded';
  readonly output: unknown;
}

export interface FailedTaskOutcome extends TaskOutcomeBase {
  readonly status: 'failed';
  readonly error: unknown;
}

export interface UnfinishedTaskOutcome extends TaskOutcomeBase {
  readonly status: 'skipped' | 'cancelled';
}

export type TaskOutcome = SucceededTaskOutcome | FailedTaskOutcome | UnfinishedTaskOutcome;

export interface ExecutionSummary {
  /** True if and only if every task succeeded. */
  readonly success: boolean;
  /** Final outcomes keyed by task ID. */
  readonly outcomes: Readonly<Record<string, TaskOutcome>>;
  /** Task IDs in the order they succeeded or failed. */
  readonly completionOrder: readonly string[];
}

/** Emitted before each invocation. */
export interface TaskStartEvent {
  readonly type: 'start';
  readonly taskId: string;
  readonly attempt: number;
}

/** Emitted after a failed attempt that will be retried. */
export interface TaskRetryEvent {
  readonly type: 'retry';
  readonly taskId: string;
  readonly failedAttempt: number;
  readonly error: unknown;
}

/** Emitted exactly once per task, when it reaches its terminal status. */
export interface TaskCompleteEvent {
  readonly type: 'complete';
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly attempts: number;
}

export type LifecycleEvent = TaskStartEvent | TaskRetryEvent | TaskCompleteEvent;

export type LifecycleListener = (event: LifecycleEvent) => void;
