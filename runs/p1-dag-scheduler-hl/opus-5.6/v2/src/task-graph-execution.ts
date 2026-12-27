import type { TaskGraph, TaskNode } from './task-graph.ts';
import { TaskIdQueue } from './task-id-queue.ts';
import type { FailureMode, TaskLifecycleListener, TaskOutcome, TaskRunSummary } from './types.ts';

/** Longest delay `setTimeout` supports; anything longer fires immediately. */
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

export interface TaskGraphExecutionOptions {
  readonly taskGraph: TaskGraph;
  readonly concurrencyLimit: number;
  readonly failureMode: FailureMode;
  readonly externalSignals: readonly AbortSignal[];
  /** Must not throw, but may cancel the run through an external signal. */
  readonly notifyListeners: TaskLifecycleListener;
}

/**
 * State of a single run of a task graph.
 *
 * Listeners, task functions and abort handlers may cancel the run at any time,
 * so outcomes are always recorded before any of them is called.
 */
export class TaskGraphExecution {
  private readonly taskGraph: TaskGraph;
  private readonly concurrencyLimit: number;
  private readonly failureMode: FailureMode;
  private readonly externalSignals: readonly AbortSignal[];
  private readonly notifyListeners: TaskLifecycleListener;

  private readonly runAbortController = new AbortController();
  private readonly readyTaskIds = new TaskIdQueue();
  private readonly activeTaskIds = new Set<string>();
  private readonly pendingDependencyCountById = new Map<string, number>();
  private readonly outcomeByTaskId = new Map<string, TaskOutcome>();
  private readonly completedTaskIds: string[] = [];
  private isDispatching = false;
  private resolveAllSettled: () => void = () => {};

  constructor(options: TaskGraphExecutionOptions) {
    this.taskGraph = options.taskGraph;
    this.concurrencyLimit = options.concurrencyLimit;
    this.failureMode = options.failureMode;
    this.externalSignals = options.externalSignals;
    this.notifyListeners = options.notifyListeners;

    for (const task of this.taskGraph.values()) {
      this.pendingDependencyCountById.set(task.id, task.dependencyIds.length);
      if (task.dependencyIds.length === 0) {
        this.readyTaskIds.enqueue(task.id);
      }
    }
  }

  async run(): Promise<TaskRunSummary> {
    const allSettled = new Promise<void>((resolve) => {
      this.resolveAllSettled = resolve;
    });

    for (const signal of this.externalSignals) {
      signal.addEventListener('abort', this.cancelRun);
    }
    if (this.externalSignals.some((signal) => signal.aborted)) {
      this.cancelRun();
    }

    this.dispatchReadyTasks();
    await allSettled;

    for (const signal of this.externalSignals) {
      signal.removeEventListener('abort', this.cancelRun);
    }
    return this.summarizeRun();
  }

  private dispatchReadyTasks(): void {
    // A task that fails synchronously gets here from inside the loop below, which then carries on.
    if (this.isDispatching) {
      return;
    }

    this.isDispatching = true;
    while (!this.runAbortController.signal.aborted && this.activeTaskIds.size < this.concurrencyLimit) {
      const taskId = this.readyTaskIds.dequeue();
      if (taskId === undefined) {
        break;
      }
      this.activeTaskIds.add(taskId);
      void this.executeTask(this.taskGraph.get(taskId)!);
    }
    this.isDispatching = false;

    // The graph is acyclic, so with nothing active there is nothing left to wait for.
    if (this.activeTaskIds.size === 0) {
      this.resolveAllSettled();
    }
  }

  /** Runs all attempts of an active task and settles it. */
  private async executeTask(task: TaskNode): Promise<void> {
    const { signal } = this.runAbortController;
    const dependencyOutputs = this.collectDependencyOutputs(task);
    let attemptCount = 0;

    while (true) {
      const attemptNumber = attemptCount + 1;
      this.notifyListeners({ type: 'task-start', taskId: task.id, attemptNumber });
      if (signal.aborted) {
        this.settleActiveTask({ taskId: task.id, status: 'cancelled', attemptCount });
        return;
      }

      attemptCount = attemptNumber;
      let output: unknown;
      try {
        output = await task.run({ taskId: task.id, attemptNumber, signal, dependencyOutputs });
      } catch (error) {
        if (signal.aborted) {
          this.settleActiveTask({ taskId: task.id, status: 'cancelled', attemptCount });
          return;
        }
        if (attemptCount > task.maxRetryCount) {
          this.settleActiveTask({ taskId: task.id, status: 'failed', attemptCount, error });
          return;
        }

        this.notifyListeners({ type: 'task-retry', taskId: task.id, failedAttemptNumber: attemptNumber, error });
        await waitForRetryDelay(task.retryDelayMs, signal);
        if (signal.aborted) {
          this.settleActiveTask({ taskId: task.id, status: 'cancelled', attemptCount });
          return;
        }
        continue;
      }

      this.settleActiveTask({ taskId: task.id, status: 'succeeded', attemptCount, output });
      return;
    }
  }

  private collectDependencyOutputs(task: TaskNode): Readonly<Record<string, unknown>> {
    // Without a prototype, any task ID is a safe key, including `__proto__`.
    const dependencyOutputs: Record<string, unknown> = Object.create(null);

    for (const dependencyId of task.dependencyIds) {
      const dependencyOutcome = this.outcomeByTaskId.get(dependencyId);
      if (dependencyOutcome?.status === 'succeeded') {
        dependencyOutputs[dependencyId] = dependencyOutcome.output;
      }
    }

    return Object.freeze(dependencyOutputs);
  }

  private settleActiveTask(outcome: TaskOutcome): void {
    this.activeTaskIds.delete(outcome.taskId);
    this.outcomeByTaskId.set(outcome.taskId, outcome);

    if (outcome.status === 'succeeded') {
      this.completedTaskIds.push(outcome.taskId);
      this.releaseDependents(outcome.taskId);
      this.notifyCompletions([outcome]);
    } else if (outcome.status === 'failed') {
      this.completedTaskIds.push(outcome.taskId);
      this.handleTaskFailure(outcome);
    } else {
      this.notifyCompletions([outcome]);
    }

    this.dispatchReadyTasks();
  }

  private releaseDependents(taskId: string): void {
    for (const dependentId of this.taskGraph.get(taskId)!.dependentIds) {
      const pendingDependencyCount = this.pendingDependencyCountById.get(dependentId)! - 1;
      this.pendingDependencyCountById.set(dependentId, pendingDependencyCount);
      if (pendingDependencyCount === 0) {
        this.readyTaskIds.enqueue(dependentId);
      }
    }
  }

  private handleTaskFailure(failedOutcome: TaskOutcome): void {
    if (this.failureMode === 'continue-on-error') {
      const skippedOutcomes = this.skipDependents(failedOutcome.taskId);
      this.notifyCompletions([failedOutcome, ...skippedOutcomes]);
      return;
    }

    const cancelledOutcomes = this.cancelUnstartedTasks();
    this.runAbortController.abort();
    this.notifyCompletions([failedOutcome, ...cancelledOutcomes]);
  }

  /** Records direct and transitive dependents as skipped; none of them can have started. */
  private skipDependents(failedTaskId: string): TaskOutcome[] {
    const skippedOutcomes: TaskOutcome[] = [];
    const unvisitedTaskIds = [failedTaskId];

    let taskId = unvisitedTaskIds.pop();
    while (taskId !== undefined) {
      for (const dependentId of this.taskGraph.get(taskId)!.dependentIds) {
        if (this.outcomeByTaskId.has(dependentId)) {
          continue;
        }
        const skippedOutcome: TaskOutcome = { taskId: dependentId, status: 'skipped', attemptCount: 0 };
        this.outcomeByTaskId.set(dependentId, skippedOutcome);
        skippedOutcomes.push(skippedOutcome);
        unvisitedTaskIds.push(dependentId);
      }
      taskId = unvisitedTaskIds.pop();
    }

    return skippedOutcomes;
  }

  /** Handles external cancellation. An arrow function, so it can be added and removed as a listener. */
  private readonly cancelRun = (): void => {
    if (this.runAbortController.signal.aborted) {
      return;
    }

    const cancelledOutcomes = this.cancelUnstartedTasks();
    const abortedSignal = this.externalSignals.find((signal) => signal.aborted);
    this.runAbortController.abort(abortedSignal?.reason);
    this.notifyCompletions(cancelledOutcomes);
  };

  private cancelUnstartedTasks(): TaskOutcome[] {
    const cancelledOutcomes: TaskOutcome[] = [];

    for (const taskId of this.taskGraph.keys()) {
      if (this.activeTaskIds.has(taskId) || this.outcomeByTaskId.has(taskId)) {
        continue;
      }
      const cancelledOutcome: TaskOutcome = { taskId, status: 'cancelled', attemptCount: 0 };
      this.outcomeByTaskId.set(taskId, cancelledOutcome);
      cancelledOutcomes.push(cancelledOutcome);
    }

    return cancelledOutcomes;
  }

  private notifyCompletions(outcomes: readonly TaskOutcome[]): void {
    for (const { taskId, status, attemptCount } of outcomes) {
      this.notifyListeners({ type: 'task-completion', taskId, status, attemptCount });
    }
  }

  private summarizeRun(): TaskRunSummary {
    const outcomeByTaskId = new Map<string, TaskOutcome>();
    let isSuccessful = true;

    for (const taskId of this.taskGraph.keys()) {
      const outcome = this.outcomeByTaskId.get(taskId)!;
      outcomeByTaskId.set(taskId, outcome);
      isSuccessful &&= outcome.status === 'succeeded';
    }

    return { isSuccessful, outcomeByTaskId, completedTaskIds: this.completedTaskIds };
  }
}

/** Resolves after the delay, or as soon as the signal is aborted. */
function waitForRetryDelay(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    let remainingDelayMs = delayMs;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const finishWait = (): void => {
      clearTimeout(retryTimer);
      signal.removeEventListener('abort', finishWait);
      resolve();
    };

    const waitForRemainingDelay = (): void => {
      if (signal.aborted || remainingDelayMs <= 0) {
        finishWait();
        return;
      }
      const timerDelayMs = Math.min(remainingDelayMs, MAX_TIMER_DELAY_MS);
      remainingDelayMs -= timerDelayMs;
      retryTimer = setTimeout(waitForRemainingDelay, timerDelayMs);
    };

    signal.addEventListener('abort', finishWait);
    waitForRemainingDelay();
  });
}
