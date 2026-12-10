export type FailureMode = 'fail-fast' | 'continue-on-error';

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

export interface TaskDefinition {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: (context: TaskContext) => unknown;
}

export interface SchedulerOptions {
  readonly concurrency?: number;
  readonly failureMode?: FailureMode;
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  readonly signal?: AbortSignal;
}

interface TaskAttempts {
  readonly taskId: string;
  readonly attempts: number;
}

export type SucceededTask = TaskAttempts & {
  readonly status: 'succeeded';
  readonly output: unknown;
};

export type TaskOutcome = SucceededTask | (TaskAttempts & (
  | { readonly status: 'failed'; readonly error: unknown }
  | { readonly status: 'skipped' | 'cancelled' }
));

export interface RunResult {
  readonly success: boolean;
  readonly results: ReadonlyMap<string, TaskOutcome>;
  readonly completionOrder: readonly string[];
}

export type LifecycleEvent =
  | { readonly type: 'start'; readonly taskId: string; readonly attempt: number }
  | { readonly type: 'retry'; readonly taskId: string; readonly attempt: number; readonly error: unknown }
  | (TaskAttempts & { readonly type: 'completion'; readonly status: TaskOutcome['status'] });

export type LifecycleListener = (event: LifecycleEvent) => void;
