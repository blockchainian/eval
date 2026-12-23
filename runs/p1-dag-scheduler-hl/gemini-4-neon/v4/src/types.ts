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
  readonly dependencyOutputs: ReadonlyMap<string, unknown>;
}

export interface TaskDefinition<TOutput = unknown> {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: (context: TaskContext) => TOutput | Promise<TOutput>;
}

export interface SchedulerOptions {
  readonly concurrency?: number;
  readonly failureMode?: FailureMode;
  readonly signal?: AbortSignal;
}

export interface RunOptions {
  readonly signal?: AbortSignal;
}

export interface SucceededTaskOutcome<TOutput = unknown> {
  readonly taskId: string;
  readonly status: 'succeeded';
  readonly attempts: number;
  readonly output: TOutput;
}

export interface FailedTaskOutcome {
  readonly taskId: string;
  readonly status: 'failed';
  readonly attempts: number;
  readonly error: unknown;
}

export interface SkippedTaskOutcome {
  readonly taskId: string;
  readonly status: 'skipped';
  readonly attempts: 0;
}

export interface CancelledTaskOutcome {
  readonly taskId: string;
  readonly status: 'cancelled';
  readonly attempts: number;
}

export type TaskOutcome<TOutput = unknown> =
  | SucceededTaskOutcome<TOutput>
  | FailedTaskOutcome
  | SkippedTaskOutcome
  | CancelledTaskOutcome;

export interface ExecutionResult {
  readonly succeeded: boolean;
  readonly outcomes: ReadonlyMap<string, TaskOutcome>;
  readonly completionOrder: readonly string[];
}

export interface TaskStartEvent {
  readonly type: 'task-start';
  readonly taskId: string;
  readonly attempt: number;
}

export interface TaskRetryEvent {
  readonly type: 'task-retry';
  readonly taskId: string;
  readonly attempt: number;
  readonly error: unknown;
}

export interface TaskCompleteEvent {
  readonly type: 'task-complete';
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly attempts: number;
}

export type TaskLifecycleEvent = TaskStartEvent | TaskRetryEvent | TaskCompleteEvent;

export type LifecycleListener = (event: TaskLifecycleEvent) => void;

export type Unsubscribe = () => void;

export interface ValidatedGraphSummary {
  readonly topologicalOrder: readonly string[];
}
