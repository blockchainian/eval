export type FailureMode = 'fail-fast' | 'continue-on-error';

export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export interface RetryPolicy {
  readonly maxRetries: number;
  readonly delayMs?: number;
}

export interface TaskContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly dependencies: Readonly<Record<string, unknown>>;
}

export type TaskFn<TResult = unknown> = (context: TaskContext) => TResult | Promise<TResult>;

export interface TaskDefinition<TResult = unknown> {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: TaskFn<TResult>;
}

export interface SchedulerOptions {
  readonly concurrency?: number;
  readonly failureMode?: FailureMode;
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  readonly signal?: AbortSignal;
}

export interface TaskOutcome<TResult = unknown> {
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly attempts: number;
  readonly output?: TResult;
  readonly error?: unknown;
}

export interface ExecutionSummary {
  readonly success: boolean;
  readonly outcomes: ReadonlyMap<string, TaskOutcome>;
  readonly completionOrder: readonly string[];
}

export interface TaskStartEvent {
  readonly type: 'taskStart';
  readonly taskId: string;
  readonly attempt: number;
}

export interface TaskRetryEvent {
  readonly type: 'taskRetry';
  readonly taskId: string;
  readonly attempt: number;
  readonly error: unknown;
}

export interface TaskCompleteEvent {
  readonly type: 'taskComplete';
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly attempts: number;
}

export type LifecycleEvent = TaskStartEvent | TaskRetryEvent | TaskCompleteEvent;

export type LifecycleListener = (event: LifecycleEvent) => void;

export type Unsubscribe = () => void;

export interface NormalizedRetryPolicy {
  readonly maxRetries: number;
  readonly delayMs: number;
}

export interface NormalizedTask {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly retry: NormalizedRetryPolicy;
  readonly run: TaskFn;
}

export interface ValidatedTaskGraph {
  readonly tasksById: ReadonlyMap<string, NormalizedTask>;
  readonly dependentsById: ReadonlyMap<string, readonly string[]>;
  readonly topologicalOrder: readonly string[];
  readonly concurrency: number;
  readonly failureMode: FailureMode;
}
