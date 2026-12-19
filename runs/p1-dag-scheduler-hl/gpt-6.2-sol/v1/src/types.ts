export type FailureMode = 'fail-fast' | 'continue-on-error';
export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export interface RetryPolicy {
  readonly maxRetries: number;
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly dependencyOutputs: Readonly<Record<string, unknown>>;
}

export interface Task {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: (context: TaskContext) => unknown;
}

export interface RunOptions {
  readonly signal?: AbortSignal;
}

export interface SchedulerOptions extends RunOptions {
  readonly concurrency?: number;
  readonly failureMode?: FailureMode;
}

export type TaskOutcome = { readonly taskId: string; readonly attempts: number } & (
  | { readonly status: 'succeeded'; readonly output: unknown }
  | { readonly status: 'failed'; readonly error: unknown }
  | { readonly status: 'skipped' | 'cancelled' }
);

export interface RunSummary {
  readonly success: boolean;
  readonly results: ReadonlyMap<string, TaskOutcome>;
  readonly completionOrder: readonly string[];
}

export type TaskEvent = { readonly taskId: string } & (
  | { readonly type: 'start'; readonly attempt: number }
  | { readonly type: 'retry'; readonly attempt: number; readonly error: unknown }
  | { readonly type: 'completion'; readonly status: TaskStatus; readonly attempts: number }
);
