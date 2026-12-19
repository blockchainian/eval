export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export type FailureMode = 'fail-fast' | 'continue-on-error';

export type ValidationErrorCode =
  | 'INVALID_CONFIG'
  | 'DUPLICATE_TASK'
  | 'UNKNOWN_DEPENDENCY'
  | 'CYCLIC_DEPENDENCY';

export interface RetryPolicy {
  readonly maxRetries: number;
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly dependencies: Readonly<Record<string, unknown>>;
}

export type TaskFunction<T = unknown> = (context: TaskContext) => T | Promise<T>;

export interface TaskDefinition<T = unknown> {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: TaskFunction<T>;
}

export interface SchedulerOptions {
  readonly concurrency?: number;
  readonly failureMode?: FailureMode;
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  readonly signal?: AbortSignal;
}

export interface TaskResult<T = unknown> {
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly attempts: number;
  readonly output?: T;
  readonly error?: unknown;
}

export interface ExecutionSummary {
  readonly succeeded: boolean;
  readonly results: ReadonlyMap<string, TaskResult>;
  readonly completionOrder: readonly string[];
}

export type TaskLifecycleEvent =
  | {
      readonly type: 'task:start';
      readonly taskId: string;
      readonly attempt: number;
    }
  | {
      readonly type: 'task:retry';
      readonly taskId: string;
      readonly attempt: number;
      readonly error: unknown;
    }
  | {
      readonly type: 'task:complete';
      readonly taskId: string;
      readonly status: TaskStatus;
      readonly attempts: number;
    };

export type TaskLifecycleListener = (event: TaskLifecycleEvent) => void;

export type Unsubscribe = () => void;
