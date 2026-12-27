export interface Task {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  run(context: TaskContext): unknown;
}

export interface RetryPolicy {
  readonly maxRetries: number;
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly outputs: ReadonlyMap<string, unknown>;
}

export interface RunOptions {
  readonly signal?: AbortSignal;
}

export interface SchedulerOptions extends RunOptions {
  readonly concurrency?: number;
  readonly failureMode?: 'fail-fast' | 'continue-on-error';
}

export interface RunResult {
  success: boolean;
  results: ReadonlyMap<string, TaskResult>;
  completionOrder: string[];
}

export type TaskResult = { taskId: string; attempts: number } & (
  | { status: 'succeeded'; output: unknown }
  | { status: 'failed'; error: unknown }
  | { status: 'skipped' | 'cancelled' }
);

export type TaskEvent =
  | { type: 'start'; taskId: string; attempt: number }
  | { type: 'retry'; taskId: string; attempt: number; error: unknown }
  | { type: 'complete'; taskId: string; status: TaskResult['status']; attempts: number };
