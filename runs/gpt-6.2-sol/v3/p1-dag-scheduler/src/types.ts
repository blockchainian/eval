export type FailureMode = 'fail-fast' | 'continue-on-error';

export type TaskStatus =
  | 'pending'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'skipped'
  | 'cancelled';

export type TerminalTaskStatus = Exclude<TaskStatus, 'pending' | 'running'>;

export interface RetryPolicy {
  readonly maxRetries: number;
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly results: ReadonlyMap<string, unknown>;
}

export interface TaskDefinition<T = unknown> {
  readonly id: string;
  readonly deps?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: (ctx: TaskContext) => Promise<T> | T;
}

export interface SchedulerOptions {
  readonly concurrency?: number;
  readonly failureMode?: FailureMode;
  readonly signal?: AbortSignal;
}

export interface TaskResult<T = unknown> {
  readonly id: string;
  readonly status: TerminalTaskStatus;
  readonly attempts: number;
  readonly value?: T;
  readonly error?: unknown;
}

export type RunEvent =
  | { readonly type: 'task:start'; readonly taskId: string; readonly attempt: number }
  | {
      readonly type: 'task:retry';
      readonly taskId: string;
      readonly attempt: number;
      readonly error: unknown;
    }
  | {
      readonly type: 'task:complete';
      readonly taskId: string;
      readonly status: TerminalTaskStatus;
      readonly attempts: number;
    };

export interface RunSummary {
  readonly succeeded: boolean;
  readonly results: ReadonlyMap<string, TaskResult>;
  readonly order: readonly string[];
}
