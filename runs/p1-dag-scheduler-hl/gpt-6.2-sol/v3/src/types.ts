export type FailureMode = 'fail-fast' | 'continue-on-error';
export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export interface RetryPolicy {
  retries: number;
  delayMs?: number;
}

export interface TaskContext {
  readonly id: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly dependencyOutputs: ReadonlyMap<string, unknown>;
}

export interface TaskDefinition {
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
  failureMode?: FailureMode;
}

export type TaskOutcome = { id: string; attempts: number } & (
  | { status: 'succeeded'; output: unknown }
  | { status: 'failed'; error: unknown }
  | { status: 'skipped' | 'cancelled' }
);

export interface RunSummary {
  success: boolean;
  results: ReadonlyMap<string, TaskOutcome>;
  order: string[];
}

export type LifecycleEvent = { readonly taskId: string } & (
  | { readonly type: 'task:start'; readonly attempt: number }
  | { readonly type: 'task:retry'; readonly attempt: number; readonly error: unknown }
  | { readonly type: 'task:complete'; readonly status: TaskStatus; readonly attempts: number }
);

export type LifecycleListener = (event: LifecycleEvent) => void;

export interface Scheduler {
  validate(): void;
  topologicalOrder(): string[];
  run(options?: RunOptions): Promise<RunSummary>;
  subscribe(listener: LifecycleListener): () => void;
}
