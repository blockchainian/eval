import type { LifecycleEvent, LifecycleEventPublisher } from './lifecycle-events.ts';
import { waitForRetryDelay } from './retry-delay.ts';
import type { GraphTask, TaskGraph } from './task-graph.ts';
import { TaskIdQueue } from './task-id-queue.ts';

export type FailureMode = 'fail-fast' | 'continue-on-error';

export type TaskOutcome = {
  readonly taskId: string;
  /** Total number of invocations; 0 if the task was never invoked. */
  readonly attempts: number;
} & (
  | { readonly status: 'succeeded'; readonly output: unknown }
  | { readonly status: 'failed'; readonly error: unknown }
  | { readonly status: 'skipped' | 'cancelled' }
);

export interface ExecutionSummary {
  /** True if and only if every task succeeded. */
  readonly success: boolean;
  /** Outcomes keyed by task ID, in definition order. */
  readonly outcomes: ReadonlyMap<string, TaskOutcome>;
  /** IDs of succeeded and failed tasks, in the order they finished. */
  readonly completionOrder: readonly string[];
  /** Errors thrown by lifecycle listeners; they never affect task execution. */
  readonly listenerErrors: readonly unknown[];
}

export interface GraphExecutionOptions {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly externalSignals: readonly AbortSignal[];
  readonly eventPublisher: LifecycleEventPublisher;
}

/** A single run of a task graph. */
export class GraphExecution {
  readonly #graph: TaskGraph;
  readonly #options: GraphExecutionOptions;
  readonly #cancellation = new AbortController();
  #resolveFinished!: () => void;
  readonly #finished = new Promise<void>((resolve) => {
    this.#resolveFinished = resolve;
  });

  readonly #readyIds = new TaskIdQueue();
  readonly #pendingDependencyCounts = new Map<string, number>();
  readonly #activeIds = new Set<string>();
  readonly #outcomes = new Map<string, TaskOutcome>();
  readonly #completionOrder: string[] = [];
  readonly #listenerErrors: unknown[] = [];
  #unstartedTasksCancelled = false;

  constructor(graph: TaskGraph, options: GraphExecutionOptions) {
    this.#graph = graph;
    this.#options = options;

    for (const task of graph.tasks.values()) {
      this.#pendingDependencyCounts.set(task.id, task.dependencyIds.size);
      if (task.dependencyIds.size === 0) {
        this.#readyIds.push(task.id);
      }
    }
  }

  async execute(): Promise<ExecutionSummary> {
    const { externalSignals } = this.#options;
    const cancelFromExternalSignal = (event: Event): void => {
      this.#cancel((event.target as AbortSignal).reason);
    };

    for (const signal of externalSignals) {
      if (signal.aborted) {
        this.#cancel(signal.reason);
      }
      signal.addEventListener('abort', cancelFromExternalSignal);
    }

    try {
      this.#advance();
      await this.#finished;
    } finally {
      for (const signal of externalSignals) {
        signal.removeEventListener('abort', cancelFromExternalSignal);
      }
    }

    return this.#summarize();
  }

  /**
   * Signals in-flight tasks immediately. Unstarted tasks are settled in a microtask because
   * a listener or task may cancel while the execution is in the middle of a state change.
   */
  #cancel(reason: unknown): void {
    if (this.#cancellation.signal.aborted) {
      return;
    }
    this.#cancellation.abort(reason);
    queueMicrotask(() => this.#advance());
  }

  /** Starts or cancels unstarted tasks as the current state allows, and detects the end of the run. */
  #advance(): void {
    const { signal } = this.#cancellation;

    // Starting a task runs caller code that may cancel the run, so recheck on every iteration.
    while (!signal.aborted && this.#readyIds.size > 0 && this.#activeIds.size < this.#options.concurrency) {
      const task = this.#graph.tasks.get(this.#readyIds.popSmallest()!)!;
      this.#activeIds.add(task.id);
      void this.#runTask(task).then(() => this.#advance());
    }

    if (signal.aborted && !this.#unstartedTasksCancelled) {
      this.#unstartedTasksCancelled = true;
      this.#cancelUnstartedTasks();
    }

    if (this.#outcomes.size === this.#graph.tasks.size) {
      this.#resolveFinished();
    }
  }

  #cancelUnstartedTasks(): void {
    for (const taskId of this.#graph.topologicalOrder) {
      if (!this.#activeIds.has(taskId) && !this.#outcomes.has(taskId)) {
        this.#settle({ taskId, status: 'cancelled', attempts: 0 });
      }
    }
  }

  /** Runs every attempt of a task and settles it. */
  async #runTask(task: GraphTask): Promise<void> {
    const { signal } = this.#cancellation;
    const taskId = task.id;
    const dependencyOutputs = this.#collectDependencyOutputs(task);
    let attempts = 0;

    while (true) {
      this.#publish({ type: 'start', taskId, attempt: attempts + 1 });

      // A start listener may have cancelled the run.
      if (signal.aborted) {
        this.#settle({ taskId, status: 'cancelled', attempts });
        return;
      }

      attempts += 1;
      let output: unknown;
      try {
        output = await task.run(Object.freeze({ taskId, attempt: attempts, signal, dependencyOutputs }));
      } catch (error) {
        if (signal.aborted) {
          this.#settle({ taskId, status: 'cancelled', attempts });
          return;
        }
        if (attempts > task.retry.maxRetries) {
          this.#settleFailed(task, attempts, error);
          return;
        }

        this.#publish({ type: 'retry', taskId, attempt: attempts, error });
        await waitForRetryDelay(task.retry.delayMs, signal);
        if (signal.aborted) {
          this.#settle({ taskId, status: 'cancelled', attempts });
          return;
        }
        continue;
      }

      this.#settleSucceeded(task, attempts, output);
      return;
    }
  }

  #collectDependencyOutputs(task: GraphTask): Readonly<Record<string, unknown>> {
    // A null prototype keeps IDs such as "__proto__" and "constructor" ordinary keys.
    const dependencyOutputs: Record<string, unknown> = Object.create(null);
    for (const dependencyId of task.dependencyIds) {
      const outcome = this.#outcomes.get(dependencyId);
      if (outcome?.status === 'succeeded') {
        dependencyOutputs[dependencyId] = outcome.output;
      }
    }
    return Object.freeze(dependencyOutputs);
  }

  #settleSucceeded(task: GraphTask, attempts: number, output: unknown): void {
    this.#completionOrder.push(task.id);

    for (const dependentId of task.dependentIds) {
      const pendingCount = this.#pendingDependencyCounts.get(dependentId)! - 1;
      this.#pendingDependencyCounts.set(dependentId, pendingCount);
      if (pendingCount === 0) {
        this.#readyIds.push(dependentId);
      }
    }

    this.#settle({ taskId: task.id, status: 'succeeded', attempts, output });
  }

  #settleFailed(task: GraphTask, attempts: number, error: unknown): void {
    this.#completionOrder.push(task.id);

    if (this.#options.failureMode === 'fail-fast') {
      this.#cancel(error);
    }
    this.#settle({ taskId: task.id, status: 'failed', attempts, error });

    if (this.#options.failureMode === 'continue-on-error') {
      this.#skipDependents(task);
    }
  }

  #skipDependents(failedTask: GraphTask): void {
    const tasksToVisit = [failedTask];

    // The array grows while it is iterated, giving a breadth-first walk without recursion.
    for (const task of tasksToVisit) {
      for (const dependentId of task.dependentIds) {
        if (!this.#outcomes.has(dependentId)) {
          this.#settle({ taskId: dependentId, status: 'skipped', attempts: 0 });
          tasksToVisit.push(this.#graph.tasks.get(dependentId)!);
        }
      }
    }
  }

  #settle(outcome: TaskOutcome): void {
    const { taskId, status, attempts } = outcome;
    this.#activeIds.delete(taskId);
    this.#outcomes.set(taskId, Object.freeze(outcome));
    this.#publish({ type: 'complete', taskId, status, attempts });
  }

  #publish(event: LifecycleEvent): void {
    for (const listenerError of this.#options.eventPublisher.publish(event)) {
      this.#listenerErrors.push(listenerError);
    }
  }

  #summarize(): ExecutionSummary {
    const outcomes = new Map<string, TaskOutcome>();
    let success = true;
    for (const taskId of this.#graph.tasks.keys()) {
      const outcome = this.#outcomes.get(taskId)!;
      outcomes.set(taskId, outcome);
      success &&= outcome.status === 'succeeded';
    }

    return {
      success,
      outcomes,
      completionOrder: this.#completionOrder,
      listenerErrors: this.#listenerErrors,
    };
  }
}
