export type TaskFailureMode = 'fail-fast' | 'continue-on-error';

export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export interface TaskRetryPolicy {
  readonly maxRetries: number;
  readonly delayMs?: number;
}

export interface NormalizedTaskRetryPolicy {
  readonly maxRetries: number;
  readonly delayMs: number;
}

export interface TaskExecutionContext {
  readonly taskId: string;
  readonly attempt: number;
  readonly signal: AbortSignal;
  readonly dependencyOutputs: Readonly<Record<string, unknown>>;
}

export interface TaskDefinition<TOutput = unknown> {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retryPolicy?: TaskRetryPolicy;
  readonly run: (context: TaskExecutionContext) => TOutput | Promise<TOutput>;
}

export interface TaskSchedulerOptions {
  readonly concurrency?: number;
  readonly failureMode?: TaskFailureMode;
  readonly signal?: AbortSignal;
}

export interface TaskRunOptions {
  readonly signal?: AbortSignal;
}

export interface TaskOutcome {
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly attempts: number;
  readonly output?: unknown;
  readonly error?: unknown;
}

export interface TaskExecutionSummary {
  readonly succeeded: boolean;
  readonly outcomes: Readonly<Record<string, TaskOutcome>>;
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

export type TaskLifecycleEvent = TaskStartEvent | TaskRetryEvent | TaskCompleteEvent;

export type TaskLifecycleListener = (event: TaskLifecycleEvent) => void;

export interface NormalizedTaskNode {
  readonly id: string;
  readonly dependencyIds: readonly string[];
  readonly retryPolicy: NormalizedTaskRetryPolicy;
  readonly run: (context: TaskExecutionContext) => unknown | Promise<unknown>;
}

export interface ValidatedTaskGraph {
  readonly taskNodesById: ReadonlyMap<string, NormalizedTaskNode>;
  readonly dependentsByTaskId: ReadonlyMap<string, readonly string[]>;
  readonly topologicalOrder: readonly string[];
}
