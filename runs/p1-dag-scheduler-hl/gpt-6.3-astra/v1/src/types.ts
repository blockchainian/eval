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

export interface Task {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  run(context: TaskContext): unknown;
}

export interface RunOptions {
  readonly signal?: AbortSignal;
}

export interface SchedulerOptions extends RunOptions {
  readonly concurrency?: number;
  readonly failureMode?: 'fail-fast' | 'continue-on-error';
}

interface InvocationCount {
  readonly taskId: string;
  readonly attempts: number;
}

export type TaskResult = InvocationCount & (
  | { readonly status: 'succeeded'; readonly output: unknown }
  | { readonly status: 'failed'; readonly error: unknown }
  | { readonly status: 'cancelled' | 'skipped' }
);

export interface RunResult {
  readonly success: boolean;
  readonly results: ReadonlyMap<string, TaskResult>;
  readonly completionOrder: readonly string[];
}

export type TaskEvent =
  | { readonly type: 'start'; readonly taskId: string; readonly attempt: number }
  | { readonly type: 'retry'; readonly taskId: string; readonly attempt: number; readonly error: unknown }
  | (InvocationCount & { readonly type: 'complete'; readonly status: TaskResult['status'] });

export type Listener = (event: TaskEvent) => void;
