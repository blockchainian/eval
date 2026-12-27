export interface Task {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: {
    readonly maxRetries: number;
    readonly delayMs?: number;
  };
  readonly run: (context: TaskContext) => unknown;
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

export type TaskResult = {
  readonly taskId: string;
  readonly attempts: number;
} & (
  | { readonly status: 'succeeded'; readonly output: unknown }
  | { readonly status: 'failed'; readonly error: unknown }
  | { readonly status: 'skipped' | 'cancelled' }
);

export interface RunResult {
  readonly success: boolean;
  readonly results: ReadonlyMap<string, TaskResult>;
  readonly completionOrder: readonly string[];
}

export type TaskEvent =
  | { readonly type: 'start'; readonly taskId: string; readonly attempt: number }
  | { readonly type: 'retry'; readonly taskId: string; readonly attempt: number; readonly error: unknown }
  | { readonly type: 'complete'; readonly taskId: string; readonly attempts: number; readonly status: TaskResult['status'] };
