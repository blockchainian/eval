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
  readonly dependencies: ReadonlyMap<string, unknown>;
}

export type TaskFn<T = unknown> = (context: TaskContext) => T | Promise<T>;

export interface TaskDefinition<T = unknown> {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: TaskFn<T>;
}

export interface SchedulerOptions {
  readonly concurrency?: number;
  readonly failureMode?: FailureMode;
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  readonly signal?: AbortSignal;
}

export type TaskResult =
  | {
      readonly taskId: string;
      readonly status: 'succeeded';
      readonly attempts: number;
      readonly value: unknown;
    }
  | {
      readonly taskId: string;
      readonly status: 'failed';
      readonly attempts: number;
      readonly error: unknown;
    }
  | {
      readonly taskId: string;
      readonly status: 'skipped';
      readonly attempts: 0;
    }
  | {
      readonly taskId: string;
      readonly status: 'cancelled';
      readonly attempts: number;
    };

export interface RunResult {
  readonly success: boolean;
  readonly results: ReadonlyMap<string, TaskResult>;
  readonly completionOrder: readonly string[];
}

export type LifecycleEvent =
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

export type LifecycleListener = (event: LifecycleEvent) => void;

export type Unsubscribe = () => void;
