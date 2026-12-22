import { waitUnlessAborted } from './abortable-delay.ts';
import type { LifecycleNotifier } from './lifecycle-notifier.ts';
import type { TaskGraph, TaskNode } from './task-graph.ts';
import { TaskIdQueue } from './task-id-queue.ts';
import type { FailureMode, RunSummary, TaskOutcome } from './types.ts';

export interface GraphRunSettings {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  /** Aborting any of these cancels the run. */
  readonly cancellationSignals: readonly AbortSignal[];
}

/** A single execution of a task graph. Holds all per-run state, so runs never affect each other. */
export class GraphRun {
  readonly #graph: TaskGraph;
  readonly #settings: GraphRunSettings;
  readonly #notifier: LifecycleNotifier;

  readonly #cancellation = new AbortController();
  #resolveAllTasksSettled!: () => void;
  readonly #allTasksSettled = new Promise<void>((resolve) => {
    this.#resolveAllTasksSettled = resolve;
  });

  readonly #unmetDependencyCounts = new Map<string, number>();
  readonly #readyIds = new TaskIdQueue();
  /** Tasks that are neither active nor settled. */
  readonly #unstartedIds: Set<string>;
  readonly #outcomes = new Map<string, TaskOutcome>();
  readonly #completionOrder: string[] = [];
  #activeCount = 0;

  constructor(graph: TaskGraph, settings: GraphRunSettings, notifier: LifecycleNotifier) {
    this.#graph = graph;
    this.#settings = settings;
    this.#notifier = notifier;
    this.#unstartedIds = new Set(graph.topologicalOrder);

    for (const node of graph.nodes.values()) {
      this.#unmetDependencyCounts.set(node.id, node.dependencies.length);
      if (node.dependencies.length === 0) {
        this.#readyIds.push(node.id);
      }
    }
  }

  /** Runs the graph to completion. Must be called only once. */
  async execute(): Promise<RunSummary> {
    const stopWatchingSignals = this.#watchCancellationSignals();

    this.#startReadyTasks();
    if (this.#outcomes.size < this.#graph.nodes.size) {
      await this.#allTasksSettled;
    }

    stopWatchingSignals();
    return this.#summarize();
  }

  // Cancellation

  #watchCancellationSignals(): () => void {
    const { cancellationSignals } = this.#settings;
    const handleAbort = (event: Event): void => {
      this.#cancel((event.target as AbortSignal).reason);
    };

    for (const signal of cancellationSignals) {
      signal.addEventListener('abort', handleAbort);
    }

    const abortedSignal = cancellationSignals.find((signal) => signal.aborted);
    if (abortedSignal !== undefined) {
      this.#cancel(abortedSignal.reason);
    }

    return () => {
      for (const signal of cancellationSignals) {
        signal.removeEventListener('abort', handleAbort);
      }
    };
  }

  #cancel(reason: unknown): void {
    if (this.#cancellation.signal.aborted) {
      return;
    }

    const cancelledIds = [...this.#unstartedIds];
    this.#readyIds.clear();
    this.#recordUnstarted(cancelledIds, 'cancelled');

    this.#cancellation.abort(reason);
    this.#notifyCompletions(cancelledIds);
  }

  // Task execution

  #startReadyTasks(): void {
    while (this.#activeCount < this.#settings.concurrency) {
      const taskId = this.#readyIds.pop();
      if (taskId === undefined) {
        return;
      }
      this.#unstartedIds.delete(taskId);
      this.#activeCount += 1;
      void this.#runTask(this.#graph.nodes.get(taskId)!);
    }
  }

  /** Settles the task in the same turn its last attempt ends, so a failure cancels the run at once. */
  async #runTask(node: TaskNode): Promise<void> {
    const { id: taskId, retry } = node;
    const { signal } = this.#cancellation;
    const dependencyOutputs = this.#collectDependencyOutputs(node);

    for (let attempt = 1; ; attempt += 1) {
      this.#notifier.notify({ type: 'start', taskId, attempt });
      if (signal.aborted) {
        // A listener cancelled the run before this attempt was invoked.
        this.#settleActiveTask(node, { taskId, status: 'cancelled', attempts: attempt - 1 });
        return;
      }

      let output: unknown;
      try {
        output = await node.run({ taskId, attempt, signal, dependencyOutputs });
      } catch (error) {
        if (signal.aborted) {
          this.#settleActiveTask(node, { taskId, status: 'cancelled', attempts: attempt });
          return;
        }
        if (attempt > retry.maxRetries) {
          this.#settleActiveTask(node, { taskId, status: 'failed', attempts: attempt, error });
          return;
        }

        this.#notifier.notify({ type: 'retry', taskId, attempt, error });
        await waitUnlessAborted(retry.delayMs, signal);
        if (signal.aborted) {
          this.#settleActiveTask(node, { taskId, status: 'cancelled', attempts: attempt });
          return;
        }
        continue;
      }

      this.#settleActiveTask(node, { taskId, status: 'succeeded', attempts: attempt, output });
      return;
    }
  }

  #collectDependencyOutputs(node: TaskNode): Readonly<Record<string, unknown>> {
    // Without a prototype, IDs such as "__proto__" are ordinary keys.
    const outputs: Record<string, unknown> = Object.create(null);
    for (const dependencyId of node.dependencies) {
      const outcome = this.#outcomes.get(dependencyId);
      if (outcome?.status === 'succeeded') {
        outputs[dependencyId] = outcome.output;
      }
    }
    return Object.freeze(outputs);
  }

  // Settlement: outcomes are recorded before listeners run, because listeners may cancel the run.

  #settleActiveTask(node: TaskNode, outcome: TaskOutcome): void {
    this.#activeCount -= 1;
    this.#recordOutcome(outcome);

    if (outcome.status === 'succeeded') {
      this.#completionOrder.push(node.id);
      this.#releaseDependents(node);
      this.#notifyCompletions([node.id]);
    } else if (outcome.status === 'failed') {
      this.#completionOrder.push(node.id);
      this.#handleFailure(node, outcome.error);
    } else {
      this.#notifyCompletions([node.id]);
    }

    this.#startReadyTasks();
  }

  #releaseDependents(node: TaskNode): void {
    for (const dependentId of node.dependents) {
      const unmetCount = this.#unmetDependencyCounts.get(dependentId)! - 1;
      this.#unmetDependencyCounts.set(dependentId, unmetCount);
      if (unmetCount === 0 && this.#unstartedIds.has(dependentId)) {
        this.#readyIds.push(dependentId);
      }
    }
  }

  #handleFailure(node: TaskNode, error: unknown): void {
    if (this.#settings.failureMode === 'fail-fast') {
      this.#notifyCompletions([node.id]);
      this.#cancel(error);
      return;
    }

    const skippedIds = this.#findUnstartedDependents(node);
    this.#recordUnstarted(skippedIds, 'skipped');
    this.#notifyCompletions([node.id, ...skippedIds]);
  }

  /** Finds direct and transitive dependents, nearest first. */
  #findUnstartedDependents(node: TaskNode): string[] {
    const foundIds = new Set<string>();
    const collectFrom = (dependentIds: readonly string[]): void => {
      for (const dependentId of dependentIds) {
        if (this.#unstartedIds.has(dependentId)) {
          foundIds.add(dependentId);
        }
      }
    };

    collectFrom(node.dependents);
    // A Set also iterates over the IDs added while it is being traversed.
    for (const foundId of foundIds) {
      collectFrom(this.#graph.nodes.get(foundId)!.dependents);
    }
    return [...foundIds];
  }

  #recordUnstarted(taskIds: readonly string[], status: 'skipped' | 'cancelled'): void {
    for (const taskId of taskIds) {
      this.#unstartedIds.delete(taskId);
      this.#recordOutcome({ taskId, status, attempts: 0 });
    }
  }

  #recordOutcome(outcome: TaskOutcome): void {
    this.#outcomes.set(outcome.taskId, outcome);
    if (this.#outcomes.size === this.#graph.nodes.size) {
      this.#resolveAllTasksSettled();
    }
  }

  #notifyCompletions(taskIds: readonly string[]): void {
    for (const taskId of taskIds) {
      const { status, attempts } = this.#outcomes.get(taskId)!;
      this.#notifier.notify({ type: 'complete', taskId, status, attempts });
    }
  }

  #summarize(): RunSummary {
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
