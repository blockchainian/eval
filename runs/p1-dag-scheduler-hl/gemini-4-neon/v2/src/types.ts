export type FailureMode = 'fail-fast' | 'continue-on-error';

export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export interface RetryPolicy {
  maxRetries: number;
  delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly dependencies: Readonly<Record<string, unknown>>;
}

export type TaskFunction<T = unknown> = (context: TaskContext) => T | Promise<T>;

export interface TaskDefinition<T = unknown> {
  id: string;
  dependencies?: readonly string[];
  retry?: RetryPolicy;
  run: TaskFunction<T>;
}

export interface SchedulerOptions {
  concurrency?: number;
  failureMode?: FailureMode;
  signal?: AbortSignal;
}

export interface RunOptions {
  signal?: AbortSignal;
}

export type TaskOutcome<T = unknown> =
  | {
      readonly taskId: string;
      readonly status: 'succeeded';
      readonly attempts: number;
      readonly value: T;
    }
  | {
      readonly taskId: string;
      readonly status: 'failed';
      readonly attempts: number;
      readonly error: unknown;
    }
  | {
      readonly taskId: string;
      readonly status: 'skipped' | 'cancelled';
      readonly attempts: number;
    };

export interface ExecutionResult {
  readonly success: boolean;
  readonly outcomes: Readonly<Record<string, TaskOutcome>>;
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
