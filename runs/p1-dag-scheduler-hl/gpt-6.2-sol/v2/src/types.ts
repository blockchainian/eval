export type FailureMode = "fail-fast" | "continue-on-error";
export type TaskStatus = "succeeded" | "failed" | "skipped" | "cancelled";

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

export interface TaskDefinition {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: (context: TaskContext) => unknown;
}

export interface RunOptions {
  readonly signal?: AbortSignal;
}

export interface SchedulerOptions extends RunOptions {
  readonly concurrency?: number;
  readonly failureMode?: FailureMode;
}

interface ResultBase {
  readonly taskId: string;
  readonly attempts: number;
}

export type TaskResult = ResultBase & (
  | { readonly status: "succeeded"; readonly output: unknown }
  | { readonly status: "failed"; readonly error: unknown }
  | { readonly status: "skipped" | "cancelled" }
);

export interface ExecutionSummary {
  readonly success: boolean;
  readonly results: ReadonlyMap<string, TaskResult>;
  readonly completionOrder: readonly string[];
}

export type LifecycleEvent =
  | { readonly type: "start"; readonly taskId: string; readonly attempt: number }
  | { readonly type: "retry"; readonly taskId: string; readonly attempt: number; readonly error: unknown }
  | { readonly type: "completion"; readonly taskId: string; readonly status: TaskStatus; readonly attempts: number };

export type LifecycleListener = (event: LifecycleEvent) => void;
