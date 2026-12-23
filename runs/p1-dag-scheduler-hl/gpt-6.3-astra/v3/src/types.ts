export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly outputs: ReadonlyMap<string, unknown>;
}

export interface Task {
  readonly id: string;
  readonly deps?: readonly string[];
  readonly retry?: { readonly maxRetries: number; readonly delayMs?: number };
  run(context: TaskContext): unknown;
}

export interface RunOptions {
  signal?: AbortSignal;
}

export interface SchedulerOptions extends RunOptions {
  concurrency?: number;
  failureMode?: 'fail-fast' | 'continue-on-error';
}

export interface TaskCompletion {
  taskId: string;
  attempts: number;
  status: 'succeeded' | 'failed' | 'skipped' | 'cancelled';
}

export type TaskResult = TaskCompletion & (
  | { status: 'succeeded'; output: unknown }
  | { status: 'failed'; error: unknown }
  | { status: 'skipped' | 'cancelled' }
);

export interface RunSummary {
  success: boolean;
  results: ReadonlyMap<string, TaskResult>;
  order: string[];
}

export interface TaskEvents {
  'task:start': { taskId: string; attempt: number };
  'task:retry': { taskId: string; attempt: number; error: unknown };
  'task:complete': TaskCompletion;
}
