import { waitForDelayOrAbort } from './abortable-delay.ts';
import type { GraphNode, TaskGraph } from './graph.ts';
import { LexicographicQueue } from './lexicographic-queue.ts';
import type { ExecutionSummary, FailureMode, LifecycleEvent, TaskContext, TaskOutcome } from './types.ts';

export interface GraphRunOptions {
  readonly graph: TaskGraph;
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  /** Aborting any of these cancels the run. */
  readonly cancellationSignals: readonly AbortSignal[];
  /** Must not throw, but may cancel the run. */
  readonly notify: (event: LifecycleEvent) => void;
}

/**
 * One execution of a task graph.
 *
 * A task is unstarted, then active, then settled. Unstarted tasks may also settle directly, as
 * skipped or cancelled. The run is over when every task has an outcome.
 */
export class GraphRun {
  readonly #graph: TaskGraph;
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #cancellationSignals: readonly AbortSignal[];
  readonly #notify: (event: LifecycleEvent) => void;

  readonly #runController = new AbortController();
  readonly #unstartedTaskIds: Set<string>;
  readonly #pendingDependencyCounts = new Map<string, number>();
  readonly #readyTaskIds = new LexicographicQueue();
  #activeTaskCount = 0;

  readonly #outcomes = new Map<string, TaskOutcome>();
  readonly #completionOrder: string[] = [];
  readonly #allTasksSettled: Promise<void>;
  #resolveAllTasksSettled!: () => void;

  constructor(options: GraphRunOptions) {
    this.#graph = options.graph;
    this.#concurrency = options.concurrency;
    this.#failureMode = options.failureMode;
    this.#cancellationSignals = options.cancellationSignals;
    this.#notify = options.notify;
    this.#unstartedTaskIds = new Set(options.graph.topologicalOrder);
    this.#allTasksSettled = new Promise((resolve) => {
      this.#resolveAllTasksSettled = resolve;
    });
  }

  /** Call once per instance. */
  async execute(): Promise<ExecutionSummary> {
    this.#queueRootTasks();
    this.#resolveIfAllTasksSettled();

    for (const signal of this.#cancellationSignals) {
      signal.addEventListener('abort', this.#cancel);
    }

    if (this.#cancellationSignals.some((signal) => signal.aborted)) {
      this.#cancel();
    }

    this.#startReadyTasks();
    await this.#allTasksSettled;

    for (const signal of this.#cancellationSignals) {
      signal.removeEventListener('abort', this.#cancel);
    }

    return this.#summarize();
  }

  #queueRootTasks(): void {
    for (const taskId of this.#graph.topologicalOrder) {
      const dependencyCount = this.#graph.getNode(taskId).dependencies.length;
      this.#pendingDependencyCounts.set(taskId, dependencyCount);

      if (dependencyCount === 0) {
        this.#readyTaskIds.push(taskId);
      }
    }
  }

  #startReadyTasks(): void {
    // Starting a task runs caller code that may cancel the run, so check again every time.
    while (!this.#isCancelled() && this.#activeTaskCount < this.#concurrency) {
      const taskId = this.#readyTaskIds.pop();

      if (taskId === undefined) {
        return;
      }

      this.#unstartedTaskIds.delete(taskId);
      this.#activeTaskCount += 1;
      void this.#runTask(this.#graph.getNode(taskId));
    }
  }

  /**
   * Finishes the task in the same tick in which its last attempt ends, so that a fail-fast failure
   * cancels the run before any later rejection is examined.
   */
  async #runTask(node: GraphNode): Promise<void> {
    const taskId = node.id;
    const dependencyOutputs = this.#collectDependencyOutputs(node);
    let attempts = 0;

    while (true) {
      this.#notify({ type: 'start', taskId, attempt: attempts + 1 });

      // A listener may have cancelled the run.
      if (this.#isCancelled()) {
        this.#finishTask(node, { taskId, status: 'cancelled', attempts });
        return;
      }

      attempts += 1;
      let output: unknown;

      try {
        output = await invokeTask(node, {
          taskId,
          attempt: attempts,
          signal: this.#runController.signal,
          dependencyOutputs,
        });
      } catch (error) {
        if (this.#isCancelled()) {
          this.#finishTask(node, { taskId, status: 'cancelled', attempts });
          return;
        }

        if (attempts > node.maxRetries) {
          this.#finishTask(node, { taskId, status: 'failed', attempts, error });
          return;
        }

        this.#notify({ type: 'retry', taskId, attempt: attempts, error });
        await waitForDelayOrAbort(node.retryDelayMs, this.#runController.signal);

        if (this.#isCancelled()) {
          this.#finishTask(node, { taskId, status: 'cancelled', attempts });
          return;
        }

        continue;
      }

      this.#finishTask(node, { taskId, status: 'succeeded', attempts, output });
      return;
    }
  }

  #finishTask(node: GraphNode, outcome: TaskOutcome): void {
    this.#activeTaskCount -= 1;

    if (outcome.status === 'succeeded') {
      this.#settle([outcome]);
      this.#queueUnblockedDependents(node);
    } else if (outcome.status === 'failed' && this.#failureMode === 'continue-on-error') {
      this.#settle([outcome, ...this.#skipDependents(node)]);
    } else {
      this.#settle([outcome]);

      if (outcome.status === 'failed') {
        this.#cancel();
      }
    }

    this.#startReadyTasks();
  }

  #collectDependencyOutputs(node: GraphNode): Readonly<Record<string, unknown>> {
    // Without a prototype, any task ID is a safe key.
    const dependencyOutputs: Record<string, unknown> = Object.create(null);

    for (const dependencyId of node.dependencies) {
      const dependencyOutcome = this.#outcomes.get(dependencyId);

      if (dependencyOutcome?.status === 'succeeded') {
        dependencyOutputs[dependencyId] = dependencyOutcome.output;
      }
    }

    return Object.freeze(dependencyOutputs);
  }

  #queueUnblockedDependents(node: GraphNode): void {
    for (const dependentId of node.dependents) {
      const pendingDependencyCount = this.#pendingDependencyCounts.get(dependentId)! - 1;
      this.#pendingDependencyCounts.set(dependentId, pendingDependencyCount);

      if (pendingDependencyCount === 0) {
        this.#readyTaskIds.push(dependentId);
      }
    }
  }

  /** Takes every direct and transitive dependent out of the unstarted tasks. */
  #skipDependents(failedNode: GraphNode): TaskOutcome[] {
    const skippedOutcomes: TaskOutcome[] = [];
    const nodesToVisit = [failedNode];

    // The array grows while it is iterated, which makes this a breadth-first walk.
    for (const node of nodesToVisit) {
      for (const dependentId of node.dependents) {
        const isNewlySkipped = this.#unstartedTaskIds.delete(dependentId);

        if (isNewlySkipped) {
          skippedOutcomes.push({ taskId: dependentId, status: 'skipped', attempts: 0 });
          nodesToVisit.push(this.#graph.getNode(dependentId));
        }
      }
    }

    return skippedOutcomes;
  }

  /** Notifies active tasks and settles all unstarted ones. Does nothing once cancelled. */
  readonly #cancel = (): void => {
    if (this.#isCancelled()) {
      return;
    }

    const cancelledOutcomes = Array.from(
      this.#unstartedTaskIds,
      (taskId): TaskOutcome => ({ taskId, status: 'cancelled', attempts: 0 }),
    );
    this.#unstartedTaskIds.clear();

    this.#runController.abort();
    this.#settle(cancelledOutcomes);
  };

  #isCancelled(): boolean {
    return this.#runController.signal.aborted;
  }

  /** Records all outcomes before notifying, so listeners that cancel the run see a consistent state. */
  #settle(outcomes: readonly TaskOutcome[]): void {
    for (const outcome of outcomes) {
      this.#outcomes.set(outcome.taskId, outcome);

      if (outcome.status === 'succeeded' || outcome.status === 'failed') {
        this.#completionOrder.push(outcome.taskId);
      }
    }

    for (const { taskId, status, attempts } of outcomes) {
      this.#notify({ type: 'complete', taskId, status, attempts });
    }

    this.#resolveIfAllTasksSettled();
  }

  #resolveIfAllTasksSettled(): void {
    if (this.#outcomes.size === this.#graph.topologicalOrder.length) {
      this.#resolveAllTasksSettled();
    }
  }

  #summarize(): ExecutionSummary {
    const outcomes = new Map<string, TaskOutcome>();
    let success = true;

    for (const taskId of this.#graph.topologicalOrder) {
      const outcome = this.#outcomes.get(taskId)!;
      outcomes.set(taskId, outcome);
      success &&= outcome.status === 'succeeded';
    }

    return { success, outcomes, completionOrder: this.#completionOrder };
  }
}

/** Turns a synchronous throw into a rejection, so both kinds of failure take the same path. */
function invokeTask(node: GraphNode, context: TaskContext): Promise<unknown> {
  try {
    return Promise.resolve(node.run(context));
  } catch (error) {
    return Promise.reject(error);
  }
}
