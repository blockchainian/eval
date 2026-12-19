export interface RetryPolicy {
  maxRetries: number;
  delayMs?: number;
}

export interface TaskContext {
  id: string;
  attempt: number;
  signal: AbortSignal;
  outputs: Readonly<Record<string, unknown>>;
}

export interface Task {
  id: string;
  dependencies?: readonly string[];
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

export type TaskResult = { id: string; attempts: number } & (
  | { status: 'succeeded'; output: unknown }
  | { status: 'failed'; error: unknown }
  | { status: 'skipped' | 'cancelled' }
);

export interface RunSummary {
  success: boolean;
  results: ReadonlyMap<string, TaskResult>;
  completionOrder: readonly string[];
}

export type TaskEvent =
  | { type: 'start'; id: string; attempt: number }
  | { type: 'retry'; id: string; attempt: number; error: unknown }
  | { type: 'complete'; id: string; status: TaskResult['status']; attempts: number };
