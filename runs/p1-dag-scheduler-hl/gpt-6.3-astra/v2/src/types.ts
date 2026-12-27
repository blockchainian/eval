export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly outputs: ReadonlyMap<string, unknown>;
}

export interface Task {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: { readonly maxRetries: number; readonly delayMs?: number };
  readonly run: (context: TaskContext) => unknown;
}

export interface RunOptions {
  signal?: AbortSignal;
}

export interface SchedulerOptions extends RunOptions {
  concurrency?: number;
  failureMode?: 'fail-fast' | 'continue-on-error';
}

export type TaskResult = {
  taskId: string;
  attempts: number;
} & (
  | { status: 'succeeded'; output: unknown; error?: never }
  | { status: 'failed'; error: unknown; output?: never }
  | { status: 'skipped' | 'cancelled'; output?: never; error?: never }
);

export interface RunSummary {
  success: boolean;
  results: ReadonlyMap<string, TaskResult>;
  completionOrder: string[];
}

export type SchedulerEvent =
  | { type: 'start'; taskId: string; attempt: number }
  | { type: 'retry'; taskId: string; attempt: number; error: unknown }
  | { type: 'complete'; taskId: string; status: TaskResult['status']; attempts: number };
