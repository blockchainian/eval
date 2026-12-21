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
  readonly dependencyOutputs: Readonly<Record<string, unknown>>;
}

export type TaskFn<TOutput = unknown> = (
  context: TaskContext
) => TOutput | Promise<TOutput>;

export interface TaskDefinition<TOutput = unknown> {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: TaskFn<TOutput>;
}

export interface TaskOutcome<TOutput = unknown> {
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly attempts: number;
  readonly output?: TOutput;
  readonly error?: unknown;
}

export interface ExecutionSummary {
  readonly success: boolean;
  readonly outcomes: ReadonlyMap<string, TaskOutcome>;
  readonly completionOrder: readonly string[];
}

export interface SchedulerOptions {
  readonly concurrency?: number;
  readonly failureMode?: FailureMode;
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  readonly signal?: AbortSignal;
}

export interface TaskStartEvent {
  readonly type: 'task:start';
  readonly taskId: string;
  readonly attempt: number;
}

export interface TaskRetryEvent {
  readonly type: 'task:retry';
  readonly taskId: string;
  readonly attempt: number;
  readonly error: unknown;
}

export interface TaskCompleteEvent {
  readonly type: 'task:complete';
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly attempts: number;
}

export type SchedulerEvent =
  | TaskStartEvent
  | TaskRetryEvent
  | TaskCompleteEvent;

export type SchedulerEventListener = (event: SchedulerEvent) => void;

export type Unsubscribe = () => void;
