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

export interface TaskOutcome<TOutput = unknown> {
  readonly taskId: string;
  readonly status: TaskStatus;
  readonly attempts: number;
  readonly output?: TOutput;
  readonly error?: unknown;
}

export interface ExecutionSummary {
  readonly succeeded: boolean;
  readonly outcomes: Readonly<Record<string, TaskOutcome>>;
  readonly completionOrder: readonly string[];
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

export interface NormalizedRetryPolicy {
  readonly maxRetries: number;
  readonly delayMs: number;
}

export interface ValidatedTaskNode {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly dependents: readonly string[];
  readonly retry: NormalizedRetryPolicy;
  readonly run: (context: TaskContext) => unknown | Promise<unknown>;
}

export interface ValidatedSchedulerOptions {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly signal?: AbortSignal;
}

export interface ValidatedTaskGraph {
  readonly nodes: ReadonlyMap<string, ValidatedTaskNode>;
  readonly topologicalOrder: readonly string[];
  readonly options: ValidatedSchedulerOptions;
}
