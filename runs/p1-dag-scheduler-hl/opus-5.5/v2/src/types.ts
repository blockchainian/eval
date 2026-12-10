export type FailureMode = 'fail-fast' | 'continue-on-error';

export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export interface RetryPolicy {
  /** Finite integer >= 0: how many extra attempts after the first one. */
  readonly maxRetries: number;
  /** Finite number >= 0, defaults to 0. */
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  /** 1-based attempt number. */
  readonly attempt: number;
  /** Aborted when the run is cancelled (externally or by fail-fast). */
  readonly signal: AbortSignal;
  /** Frozen map of direct dependency ID -> that dependency's output. */
  readonly dependencyOutputs: Readonly<Record<string, unknown>>;
}

export interface TaskDefinition {
  readonly id: string;
  readonly dependsOn?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: (context: TaskContext) => unknown;
}

export interface SchedulerOptions {
  /** `Infinity` (default) or an integer >= 1. */
  readonly concurrency?: number;
  /** Defaults to `'fail-fast'`. */
  readonly failureMode?: FailureMode;
  /** Cancels every run of this scheduler when aborted. */
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  /** Cancels this run when aborted. */
  readonly signal?: AbortSignal;
}

export interface TaskResult {
  readonly taskId: string;
  readonly status: TaskStatus;
  /** Number of invocations; 0 if never invoked. */
  readonly attempts: number;
  /** Present only when `status === 'succeeded'`. */
  readonly output?: unknown;
  /** Present only when `status === 'failed'`. */
  readonly error?: unknown;
}

export interface RunResult {
  /** True iff every task succeeded (true for zero tasks). */
  readonly success: boolean;
  /** Final outcome per task, keyed by task ID, in task definition order. */
  readonly results: ReadonlyMap<string, TaskResult>;
  /** Task IDs in the order they reached `succeeded` or `failed`. */
  readonly completionOrder: readonly string[];
}

export type SchedulerEvent =
  | { readonly type: 'taskStart'; readonly taskId: string; readonly attempt: number }
  | { readonly type: 'taskRetry'; readonly taskId: string; readonly attempt: number; readonly error: unknown }
  | { readonly type: 'taskComplete'; readonly taskId: string; readonly status: TaskStatus; readonly attempts: number };

export type SchedulerListener = (event: SchedulerEvent) => void;
