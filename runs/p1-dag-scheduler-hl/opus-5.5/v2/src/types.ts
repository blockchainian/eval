export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export type FailureMode = 'fail-fast' | 'continue-on-error';

export interface RetryPolicy {
  /** Maximum number of retries after the initial attempt (finite integer >= 0). */
  readonly maxRetries: number;
  /** Delay between attempts in milliseconds (finite number >= 0). Defaults to 0. */
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  /** 1-based attempt number. */
  readonly attempt: number;
  /** Aborted when the run is cancelled (externally or by fail-fast). */
  readonly signal: AbortSignal;
  /** Outputs of the task's direct dependencies, keyed by dependency ID. */
  readonly dependencyOutputs: ReadonlyMap<string, unknown>;
}

export interface TaskDefinition {
  readonly id: string;
  readonly dependsOn?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: (context: TaskContext) => unknown;
}

export interface SchedulerOptions {
  /** `Infinity` (default) or a positive integer. */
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

export interface TaskOutcome {
  readonly taskId: string;
  readonly status: TaskStatus;
  /** Total number of invocations; 0 if never invoked. */
  readonly attempts: number;
  /** Present only when `status` is `'succeeded'`. */
  readonly output?: unknown;
  /** Present only when `status` is `'failed'`. */
  readonly error?: unknown;
}

export interface RunSummary {
  /** True if and only if every task succeeded (true for an empty graph). */
  readonly success: boolean;
  /** Final outcome of every task, keyed by task ID, in topological order. */
  readonly tasks: ReadonlyMap<string, TaskOutcome>;
  /** Task IDs in the chronological order they reached `succeeded` or `failed`. */
  readonly completionOrder: readonly string[];
}

export type SchedulerEvent =
  | { readonly type: 'taskStart'; readonly taskId: string; readonly attempt: number }
  | { readonly type: 'taskRetry'; readonly taskId: string; readonly attempt: number; readonly error: unknown }
  | {
      readonly type: 'taskComplete';
      readonly taskId: string;
      readonly status: TaskStatus;
      readonly attempts: number;
    };

export type SchedulerListener = (event: SchedulerEvent) => void;
