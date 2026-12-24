export type FailureMode = 'fail-fast' | 'continue-on-error';

export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export interface RetryPolicy {
  maxRetries: number;
  delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly dependencyOutputs: ReadonlyMap<string, unknown>;
}

export interface TaskDefinition {
  id: string;
  dependencies?: readonly string[];
  retry?: RetryPolicy;
  run: (context: TaskContext) => unknown;
}

export interface SchedulerOptions {
  concurrency?: number;
  failureMode?: FailureMode;
  signal?: AbortSignal;
}

export interface RunOptions {
  signal?: AbortSignal;
}

export interface TaskResult {
  taskId: string;
  status: TaskStatus;
  attempts: number;
  output?: unknown;
  error?: unknown;
}

export interface RunSummary {
  success: boolean;
  results: ReadonlyMap<string, TaskResult>;
  completionOrder: string[];
}

export type SchedulerEvent =
  | { type: 'start'; taskId: string; attempt: number }
  | { type: 'retry'; taskId: string; attempt: number; error: unknown }
  | { type: 'complete'; taskId: string; status: TaskStatus; attempts: number };

export type SchedulerListener = (event: SchedulerEvent) => void;
