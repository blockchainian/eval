export interface RetryPolicy {
  maxRetries: number;
  delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly dependencyOutputs: Readonly<Record<string, unknown>>;
}

export interface TaskDefinition {
  id: string;
  dependencyIds?: readonly string[];
  retryPolicy?: RetryPolicy;
  run: (context: TaskContext) => unknown;
}

export type FailureMode = 'fail-fast' | 'continue-on-error';

export interface SchedulerOptions {
  concurrency?: number;
  failureMode?: FailureMode;
  signal?: AbortSignal;
}

export interface RunOptions {
  signal?: AbortSignal;
}

export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export interface TaskOutcome {
  taskId: string;
  status: TaskStatus;
  attempts: number;
  output?: unknown;
  error?: unknown;
}

export interface ExecutionSummary {
  succeeded: boolean;
  outcomesByTaskId: ReadonlyMap<string, TaskOutcome>;
  completionOrder: readonly string[];
}

export type SchedulerEvent =
  | { type: 'task-start'; taskId: string; attempt: number }
  | { type: 'task-retry'; taskId: string; attempt: number; error: unknown }
  | { type: 'task-complete'; taskId: string; status: TaskStatus; attempts: number };

export type SchedulerEventListener = (event: SchedulerEvent) => void;
