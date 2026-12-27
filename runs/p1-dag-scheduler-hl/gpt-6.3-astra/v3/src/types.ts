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
  dependencies?: readonly string[];
  retry?: RetryPolicy;
  run: (context: TaskContext) => unknown;
}

export interface RunOptions {
  signal?: AbortSignal;
}

export interface SchedulerOptions extends RunOptions {
  concurrency?: number;
  failureMode?: 'fail-fast' | 'continue-on-error';
}

export interface TaskResult {
  taskId: string;
  status: 'succeeded' | 'failed' | 'skipped' | 'cancelled';
  attempts: number;
  output?: unknown;
  error?: unknown;
}

export interface RunResult {
  success: boolean;
  results: ReadonlyMap<string, TaskResult>;
  completionOrder: string[];
}

export type TaskEvent =
  | { type: 'start'; taskId: string; attempt: number }
  | { type: 'retry'; taskId: string; attempt: number; error: unknown }
  | { type: 'complete'; taskId: string; status: TaskResult['status']; attempts: number };

export type TaskListener = (event: TaskEvent) => void;
