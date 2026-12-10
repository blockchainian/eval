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

export type TaskFunction<TOutput = unknown> = (
  context: TaskContext
) => TOutput | Promise<TOutput>;

export interface TaskDefinition<TOutput = unknown> {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: TaskFunction<TOutput>;
}

export interface SchedulerOptions {
  readonly concurrency?: number;
  readonly failureMode?: FailureMode;
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  readonly signal?: AbortSignal;
}

export interface TaskOutcome<TOutput = unknown> {
  readonly id: string;
  readonly status: TaskStatus;
  readonly attempts: number;
  readonly value?: TOutput;
  readonly error?: unknown;
}

export interface ExecutionSummary {
  readonly success: boolean;
  readonly results: Readonly<Record<string, TaskOutcome>>;
  readonly completionOrder: readonly string[];
}

export interface TaskStartEvent {
  readonly type: 'start';
  readonly taskId: string;
  readonly attempt: number;
}

export interface TaskRetryEvent {
  readonly type: 'retry';
  readonly taskId: string;
  readonly attempt: number;
  readonly error: unknown;
}

export interface TaskCompleteEvent {
  readonly type: 'complete';
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly attempts: number;
}

export type LifecycleEvent =
  | TaskStartEvent
  | TaskRetryEvent
  | TaskCompleteEvent;

export type LifecycleListener = (event: LifecycleEvent) => void;

export type Unsubscribe = () => void;
