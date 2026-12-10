export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export type FailureMode = 'fail-fast' | 'continue-on-error';

export interface RetryPolicy {
  /** Finite integer >= 0: retries allowed after the initial attempt. */
  readonly maxRetries: number;
  /** Finite number >= 0; defaults to 0. */
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  /** 1-based attempt number. */
  readonly attempt: number;
  /** Aborted when the run is cancelled (fail-fast failure or external cancellation). */
  readonly signal: AbortSignal;
  /** Frozen view of the outputs of this task's direct dependencies only. */
  readonly dependencyOutputs: Readonly<Record<string, unknown>>;
}

export type TaskFunction = (context: TaskContext) => unknown;

export interface TaskDefinition {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: TaskFunction;
}

export interface SchedulerConfig {
  readonly tasks: readonly TaskDefinition[];
  /** `Infinity` (default) or an integer >= 1. */
  readonly concurrency?: number;
  /** Defaults to 'fail-fast'. */
  readonly failureMode?: FailureMode;
  /** Aborting it cancels every run of this scheduler. */
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  /** Aborting it cancels this run. */
  readonly signal?: AbortSignal;
}

export interface TaskResult {
  readonly id: string;
  readonly status: TaskStatus;
  /** Total invocations; 0 if never invoked. */
  readonly attempts: number;
  /** Present only when status is 'succeeded'. */
  readonly output?: unknown;
  /** Present only when status is 'failed'. */
  readonly error?: unknown;
}

export interface RunResult {
  /** True iff every task succeeded; true for zero tasks. */
  readonly success: boolean;
  /** Keyed by task ID, iterated in topological order. */
  readonly results: ReadonlyMap<string, TaskResult>;
  /** Task IDs in the chronological order they reached 'succeeded' or 'failed'. */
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

/** A validated, normalized task. */
export interface CompiledTask {
  readonly id: string;
  /** Deduplicated, in first-occurrence order. */
  readonly dependencies: readonly string[];
  /** Direct dependents, sorted lexicographically. */
  readonly dependents: readonly string[];
  readonly maxRetries: number;
  readonly delayMs: number;
  readonly run: TaskFunction;
}

/** A validated graph plus normalized run settings. */
export interface CompiledGraph {
  /** Deterministic topological order (lexicographic tie-break). */
  readonly order: readonly string[];
  /** Keyed by task ID, iterated in topological order. */
  readonly tasks: ReadonlyMap<string, CompiledTask>;
  readonly concurrency: number;
  readonly failureMode: FailureMode;
}
