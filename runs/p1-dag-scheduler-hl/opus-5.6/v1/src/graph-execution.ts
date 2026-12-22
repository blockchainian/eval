import { waitUnlessAborted } from './abortable-delay.ts';
import type { LifecycleNotifier } from './lifecycle-notifier.ts';
import { ReadyQueue } from './ready-queue.ts';
import type { TaskGraph, TaskNode } from './task-graph.ts';
import type { ExecutionSummary, FailureMode, TaskOutcome } from './types.ts';

export interface GraphExecutionOptions {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly cancellationSignals: readonly AbortSignal[];
  readonly notifier: LifecycleNotifier;
}

/** The state of one run of a task graph. Call `execute` once per instance. */
export class GraphExecution {
  readonly #graph: TaskGraph;
  readonly #options: GraphExecutionOptions;
  readonly #cancellation = new AbortController();

  readonly #unsatisfiedCounts = new Map<string, number>();
  readonly #readyQueue = new ReadyQueue();
  readonly #startedTaskIds = new Set<string>();
  readonly #outcomes = new Map<string, TaskOutcome>();
  readonly #completionOrder: string[] = [];

  #activeCount = 0;
  #isDispatching = false;
  #resolveAllSettled: () => void = () => {};

  constructor(graph: TaskGraph, options: GraphExecutionOptions) {
    this.#graph = graph;
    this.#options = options;
  }

  async execute(): Promise<ExecutionSummary> {
    if (this.#graph.nodes.size > 0) {
      const allSettled = new Promise<void>((resolve) => {
        this.#resolveAllSettled = resolve;
      });

      const stopObserving = this.#observeCancellationSignals();
      this.#queueRootTasks();
      this.#dispatchReadyTasks();

      await allSettled;
      stopObserving();
    }

    return this.#summarize();
  }

  // Cancellation

  #observeCancellationSignals(): () => void {
    const signals = this.#options.cancellationSignals;
    const cancelFromSignal = (event: Event): void => {
      this.#cancel((event.target as AbortSignal).reason);
    };

    for (const signal of signals) {
      signal.addEventListener('abort', cancelFromSignal);
    }

    const abortedSignal = signals.find((signal) => signal.aborted);

    if (abortedSignal !== undefined) {
      this.#cancel(abortedSignal.reason);
    }

    return () => {
      for (const signal of signals) {
        signal.removeEventListener('abort', cancelFromSignal);
      }
    };
  }

  #isCancelled(): boolean {
    return this.#cancellation.signal.aborted;
  }

  /** Signals the in-flight tasks and settles every unstarted task as cancelled. */
  #cancel(reason: unknown): void {
    if (this.#isCancelled()) {
      return;
    }

    this.#cancellation.abort(reason);

    for (const taskId of this.#graph.topologicalOrder) {
      if (this.#isUnstarted(taskId)) {
        this.#recordOutcome({ taskId, status: 'cancelled', attempts: 0 });
      }
    }
  }

  // Dispatch

  #queueRootTasks(): void {
    for (const node of this.#graph.nodes.values()) {
      this.#unsatisfiedCounts.set(node.id, node.dependencyIds.length);

      if (node.dependencyIds.length === 0) {
        this.#readyQueue.add(node.id);
      }
    }
  }

  #dispatchReadyTasks(): void {
    // A task that settles synchronously re-enters here; the outer loop picks up what it released.
    if (this.#isDispatching) {
      return;
    }

    this.#isDispatching = true;

    while (
      !this.#isCancelled() &&
      !this.#readyQueue.isEmpty &&
      this.#activeCount < this.#options.concurrency
    ) {
      const taskId = this.#readyQueue.takeSmallest()!;
      this.#startedTaskIds.add(taskId);
      this.#activeCount += 1;
      void this.#runTask(this.#graph.nodes.get(taskId)!);
    }

    this.#isDispatching = false;
  }

  #isUnstarted(taskId: string): boolean {
    return !this.#startedTaskIds.has(taskId) && !this.#outcomes.has(taskId);
  }

  // Running one task

  async #runTask(node: TaskNode): Promise<void> {
    const taskId = node.id;
    const dependencyOutputs = this.#collectDependencyOutputs(node);
    let attempts = 0;

    while (true) {
      const attempt = attempts + 1;
      this.#options.notifier.notify({ type: 'start', taskId, attempt });

      // A start listener may have cancelled the run.
      if (this.#isCancelled()) {
        this.#finishTask({ taskId, status: 'cancelled', attempts });
        return;
      }

      attempts = attempt;

      try {
        const result = node.run({
          taskId,
          attempt,
          signal: this.#cancellation.signal,
          dependencyOutputs,
        });
        // Awaiting only promises lets a synchronous failure cancel the run before other tasks start.
        const output = isPromiseLike(result) ? await result : result;

        this.#finishTask({ taskId, status: 'succeeded', attempts, output });
        return;
      } catch (error) {
        if (this.#isCancelled()) {
          this.#finishTask({ taskId, status: 'cancelled', attempts });
          return;
        }

        if (attempts > node.retry.maxRetries) {
          this.#finishTask({ taskId, status: 'failed', attempts, error });
          return;
        }

        this.#options.notifier.notify({ type: 'retry', taskId, failedAttempt: attempt, error });
      }

      await waitUnlessAborted(node.retry.delayMs, this.#cancellation.signal);

      if (this.#isCancelled()) {
        this.#finishTask({ taskId, status: 'cancelled', attempts });
        return;
      }
    }
  }

  #collectDependencyOutputs(node: TaskNode): Readonly<Record<string, unknown>> {
    const dependencyOutputs = createTaskRecord<unknown>();

    for (const dependencyId of node.dependencyIds) {
      const dependencyOutcome = this.#outcomes.get(dependencyId);

      if (dependencyOutcome?.status === 'succeeded') {
        dependencyOutputs[dependencyId] = dependencyOutcome.output;
      }
    }

    return Object.freeze(dependencyOutputs);
  }

  // Settling

  /** Settles a started task, applies its effect on the other tasks and frees its slot. */
  #finishTask(outcome: TaskOutcome): void {
    this.#activeCount -= 1;
    this.#recordOutcome(outcome);

    if (outcome.status === 'succeeded') {
      this.#releaseDependents(outcome.taskId);
    } else if (outcome.status === 'failed') {
      if (this.#options.failureMode === 'fail-fast') {
        this.#cancel(outcome.error);
      } else {
        this.#skipDependents(outcome.taskId);
      }
    }

    this.#dispatchReadyTasks();
  }

  #recordOutcome(outcome: TaskOutcome): void {
    const { taskId, status, attempts } = outcome;
    this.#outcomes.set(taskId, outcome);

    if (status === 'succeeded' || status === 'failed') {
      this.#completionOrder.push(taskId);
    }

    this.#options.notifier.notify({ type: 'complete', taskId, status, attempts });

    if (this.#outcomes.size === this.#graph.nodes.size) {
      this.#resolveAllSettled();
    }
  }

  #releaseDependents(taskId: string): void {
    for (const dependentId of this.#graph.nodes.get(taskId)!.dependentIds) {
      const unsatisfiedCount = this.#unsatisfiedCounts.get(dependentId)! - 1;
      this.#unsatisfiedCounts.set(dependentId, unsatisfiedCount);

      if (unsatisfiedCount === 0) {
        this.#readyQueue.add(dependentId);
      }
    }
  }

  /** Skips every direct and transitive dependent, nearest first. */
  #skipDependents(failedTaskId: string): void {
    const unsatisfiableTaskIds = [failedTaskId];

    // The array grows while it is being iterated.
    for (const taskId of unsatisfiableTaskIds) {
      for (const dependentId of this.#graph.nodes.get(taskId)!.dependentIds) {
        if (this.#isUnstarted(dependentId)) {
          this.#recordOutcome({ taskId: dependentId, status: 'skipped', attempts: 0 });
          unsatisfiableTaskIds.push(dependentId);
        }
      }
    }
  }

  #summarize(): ExecutionSummary {
    const outcomes = createTaskRecord<TaskOutcome>();
    let success = true;

    for (const taskId of this.#graph.topologicalOrder) {
      const outcome = this.#outcomes.get(taskId)!;
      outcomes[taskId] = outcome;
      success &&= outcome.status === 'succeeded';
    }

    return { success, outcomes, completionOrder: this.#completionOrder };
  }
}

/** Without a prototype, IDs such as '__proto__' and 'constructor' are ordinary keys. */
function createTaskRecord<Value>(): Record<string, Value> {
  return Object.create(null) as Record<string, Value>;
}

function isPromiseLike(result: unknown): result is PromiseLike<unknown> {
  return (
    ((typeof result === 'object' && result !== null) || typeof result === 'function') &&
    typeof (result as { then?: unknown }).then === 'function'
  );
}
