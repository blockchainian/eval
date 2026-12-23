export type FailureMode = 'fail-fast' | 'continue-on-error';

export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export interface RetryPolicy {
  /** Retries allowed after the initial attempt; a finite integer >= 0. */
  readonly maxRetries: number;
  /** Wait before each retry in milliseconds; a finite number >= 0. Defaults to 0. */
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  /** 1-based attempt number. */
  readonly attempt: number;
  /** Aborted when the run is cancelled. */
  readonly signal: AbortSignal;
  /** Frozen, prototype-less record of direct dependency outputs, keyed by task ID. */
  readonly dependencyOutputs: Readonly<Record<string, unknown>>;
}

export interface TaskDefinition {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  /** Performs the task, returning its output directly or through a promise. */
  run(context: TaskContext): unknown;
}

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

interface TaskOutcomeBase {
  readonly taskId: string;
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

export interface RunSummary {
  /** True if and only if every task succeeded. */
  readonly success: boolean;
  /** Outcome of every task by ID, iterated in topological order. */
  readonly outcomes: ReadonlyMap<string, TaskOutcome>;
  /** IDs of succeeded and failed tasks in the order they settled. */
  readonly completionOrder: readonly string[];
}

export interface TaskStartEvent {
  readonly type: 'start';
  readonly taskId: string;
  readonly attempt: number;
}

export interface TaskRetryEvent {
  readonly type: 'retry';
  readonly taskId: string;
  /** The attempt that failed. */
  readonly attempt: number;
  readonly error: unknown;
}

export interface TaskCompleteEvent {
  readonly type: 'complete';
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly attempts: number;
}

export type LifecycleEvent = TaskStartEvent | TaskRetryEvent | TaskCompleteEvent;

export type LifecycleListener = (event: LifecycleEvent) => void;
