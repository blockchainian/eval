export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly outputs: ReadonlyMap<string, unknown>;
}

export interface RetryPolicy {
  maxRetries: number;
  delayMs?: number;
}

export interface Task {
  id: string;
  deps?: readonly string[];
  retry?: RetryPolicy;
  run(context: TaskContext): unknown;
}

export interface RunOptions {
  signal?: AbortSignal;
}

export interface SchedulerOptions extends RunOptions {
  concurrency?: number;
  failureMode?: 'fail-fast' | 'continue-on-error';
}

export type TaskOutcome =
  | { status: 'succeeded'; output: unknown }
  | { status: 'failed'; error: unknown }
  | { status: 'skipped' | 'cancelled' };

export type TaskResult = TaskOutcome & { taskId: string; attempts: number };
export type TaskStatus = TaskOutcome['status'];

export interface RunSummary {
  success: boolean;
  results: Map<string, TaskResult>;
  order: string[];
}

export type TaskEvent =
  | { type: 'task:start'; taskId: string; attempt: number }
  | { type: 'task:retry'; taskId: string; attempt: number; error: unknown }
  | { type: 'task:complete'; taskId: string; status: TaskStatus; attempts: number };
