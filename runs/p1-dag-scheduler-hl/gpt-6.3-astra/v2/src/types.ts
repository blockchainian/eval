export interface TaskContext {
  readonly id: string;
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

export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export type TaskResult = { id: string; attempts: number } & (
  | { status: 'succeeded'; output: unknown; error?: never }
  | { status: 'failed'; error: unknown; output?: never }
  | { status: 'skipped' | 'cancelled'; output?: never; error?: never }
);

export interface RunResult {
  success: boolean;
  results: ReadonlyMap<string, TaskResult>;
  completionOrder: string[];
}

export type TaskEvent =
  | { type: 'start'; id: string; attempt: number }
  | { type: 'retry'; id: string; attempt: number; error: unknown }
  | { type: 'complete'; id: string; status: TaskStatus; attempts: number };
