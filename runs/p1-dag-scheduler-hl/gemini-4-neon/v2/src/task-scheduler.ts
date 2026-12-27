import { InvalidTaskConfigError } from './errors.ts';
import { buildTaskGraph, TaskIdMinHeap } from './task-graph.ts';
import type {
  TaskDefinition,
  TaskExecutionContext,
  TaskExecutionSummary,
  TaskFailureMode,
  TaskLifecycleEvent,
  TaskLifecycleListener,
  TaskOutcome,
  TaskRunOptions,
  TaskSchedulerOptions,
  ValidatedTaskGraph,
} from './types.ts';

const VALID_FAILURE_MODES = new Set<string>(['fail-fast', 'continue-on-error']);

export class TaskScheduler {
  private readonly taskGraph: ValidatedTaskGraph;
  private readonly concurrency: number;
  private readonly failureMode: TaskFailureMode;
  private readonly schedulerSignal?: AbortSignal;
  private readonly lifecycleListeners = new Set<TaskLifecycleListener>();

  constructor(tasks: readonly TaskDefinition[], options: TaskSchedulerOptions = {}) {
    this.concurrency = validateConcurrency(options.concurrency);
    this.failureMode = validateFailureMode(options.failureMode);
    this.schedulerSignal = options.signal;
    this.taskGraph = buildTaskGraph(tasks);
  }

  getTopologicalOrder(): readonly string[] {
    return this.taskGraph.topologicalOrder;
  }

  subscribe(listener: TaskLifecycleListener): () => void {
    this.lifecycleListeners.add(listener);

    let isUnsubscribed = false;
    return () => {
      if (isUnsubscribed) {
        return;
      }

      isUnsubscribed = true;
      this.lifecycleListeners.delete(listener);
    };
  }

  run(runOptions: TaskRunOptions = {}): Promise<TaskExecutionSummary> {
    const externalSignals: AbortSignal[] = [];

    if (this.schedulerSignal !== undefined) {
      externalSignals.push(this.schedulerSignal);
    }

    if (runOptions.signal !== undefined && runOptions.signal !== this.schedulerSignal) {
      externalSignals.push(runOptions.signal);
    }

    const execution = new TaskRunExecution(
      this.taskGraph,
      this.concurrency,
      this.failureMode,
      externalSignals,
      this.emitLifecycleEvent,
    );

    return execution.execute();
  }

  private readonly emitLifecycleEvent = (event: TaskLifecycleEvent): void => {
    const listenersSnapshot = [...this.lifecycleListeners];

    for (const listener of listenersSnapshot) {
      if (!this.lifecycleListeners.has(listener)) {
        continue;
      }

      try {
        listener(event);
      } catch {
        // Isolate listener failures so scheduler state remains consistent.
      }
    }
  };
}

class TaskRunExecution {
  private readonly taskGraph: ValidatedTaskGraph;
  private readonly concurrency: number;
  private readonly failureMode: TaskFailureMode;
  private readonly externalSignals: readonly AbortSignal[];
  private readonly emitLifecycleEvent: (event: TaskLifecycleEvent) => void;

  private readonly runAbortController = new AbortController();
  private readonly outcomesByTaskId = new Map<string, TaskOutcome>();
  private readonly outputsByTaskId = new Map<string, unknown>();
  private readonly remainingDependencyCountByTaskId = new Map<string, number>();
  private readonly readyTaskHeap = new TaskIdMinHeap();
  private readonly activeTaskIds = new Set<string>();
  private readonly completionOrder: string[] = [];

  private isCancelled = false;
  private isDispatching = false;
  private resolveExecution?: (summary: TaskExecutionSummary) => void;

  constructor(
    taskGraph: ValidatedTaskGraph,
    concurrency: number,
    failureMode: TaskFailureMode,
    externalSignals: readonly AbortSignal[],
    emitLifecycleEvent: (event: TaskLifecycleEvent) => void,
  ) {
    this.taskGraph = taskGraph;
    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.externalSignals = externalSignals;
    this.emitLifecycleEvent = emitLifecycleEvent;
  }

  async execute(): Promise<TaskExecutionSummary> {
    if (this.taskGraph.taskNodesById.size === 0) {
      return Object.freeze({
        succeeded: true,
        outcomes: Object.freeze({}),
        completionOrder: Object.freeze([]),
      });
    }

    if (this.externalSignals.some((signal) => signal.aborted)) {
      this.isCancelled = true;
      this.runAbortController.abort();
      this.cancelUnstartedTasks();
      return this.buildSummary();
    }

    // Initialize dependency counters and seed initially ready tasks.
    for (const [taskId, taskNode] of this.taskGraph.taskNodesById) {
      const dependencyCount = taskNode.dependencyIds.length;
      this.remainingDependencyCountByTaskId.set(taskId, dependencyCount);

      if (dependencyCount === 0) {
        this.readyTaskHeap.push(taskId);
      }
    }

    const onExternalAbort = (): void => {
      this.cancelRun();
    };

    for (const signal of this.externalSignals) {
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      return await new Promise<TaskExecutionSummary>((resolve) => {
        this.resolveExecution = resolve;
        this.dispatchReadyTasks();
        this.checkExecutionComplete();
      });
    } finally {
      for (const signal of this.externalSignals) {
        signal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  private dispatchReadyTasks(): void {
    if (this.isDispatching) {
      return;
    }

    this.isDispatching = true;

    try {
      while (!this.isCancelled && this.activeTaskIds.size < this.concurrency && this.readyTaskHeap.size > 0) {
        const nextTaskId = this.readyTaskHeap.pop();

        if (nextTaskId === undefined) {
          break;
        }

        if (this.outcomesByTaskId.has(nextTaskId)) {
          continue;
        }

        this.activeTaskIds.add(nextTaskId);
        void this.executeTask(nextTaskId);
      }
    } finally {
      this.isDispatching = false;
    }
  }

  private async executeTask(taskId: string): Promise<void> {
    const taskNode = this.taskGraph.taskNodesById.get(taskId);

    if (taskNode === undefined) {
      this.activeTaskIds.delete(taskId);
      return;
    }

    const dependencyOutputs = buildDependencyOutputs(taskNode.dependencyIds, this.outputsByTaskId);
    const maxAttempts = taskNode.retryPolicy.maxRetries + 1;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const context: TaskExecutionContext = Object.freeze({
        taskId,
        attempt,
        signal: this.runAbortController.signal,
        dependencyOutputs,
      });

      this.emitLifecycleEvent({ type: 'start', taskId, attempt });

      let taskOutput: unknown;
      let didAttemptFail = false;
      let attemptError: unknown;

      try {
        taskOutput = await taskNode.run(context);
      } catch (err) {
        didAttemptFail = true;
        attemptError = err;
      }

      if (!didAttemptFail) {
        this.finishActiveTask({
          taskId,
          status: 'succeeded',
          attempts: attempt,
          output: taskOutput,
        });
        return;
      }

      if (this.isCancelled) {
        this.finishActiveTask({
          taskId,
          status: 'cancelled',
          attempts: attempt,
        });
        return;
      }

      if (attempt < maxAttempts) {
        this.emitLifecycleEvent({
          type: 'retry',
          taskId,
          attempt,
          error: attemptError,
        });

        if (this.isCancelled) {
          this.finishActiveTask({
            taskId,
            status: 'cancelled',
            attempts: attempt,
          });
          return;
        }

        if (taskNode.retryPolicy.delayMs > 0) {
          const wasAborted = await waitForRetryDelay(
            taskNode.retryPolicy.delayMs,
            this.runAbortController.signal,
          );

          if (wasAborted || this.isCancelled) {
            this.finishActiveTask({
              taskId,
              status: 'cancelled',
              attempts: attempt,
            });
            return;
          }
        }

        continue;
      }

      this.finishActiveTask({
        taskId,
        status: 'failed',
        attempts: attempt,
        error: attemptError,
      });
      return;
    }
  }

  private finishActiveTask(outcome: TaskOutcome): void {
    this.activeTaskIds.delete(outcome.taskId);
    this.settleTask(outcome);

    if (outcome.status === 'succeeded') {
      this.outputsByTaskId.set(outcome.taskId, outcome.output);

      if (!this.isCancelled) {
        this.enqueueReadyDependents(outcome.taskId);
      }
    } else if (outcome.status === 'failed') {
      if (this.failureMode === 'fail-fast') {
        this.cancelRun();
      } else {
        this.skipDependentsOf(outcome.taskId);
      }
    }

    this.dispatchReadyTasks();
    this.checkExecutionComplete();
  }

  private enqueueReadyDependents(completedTaskId: string): void {
    const dependentIds = this.taskGraph.dependentsByTaskId.get(completedTaskId);

    if (dependentIds === undefined) {
      return;
    }

    for (const dependentId of dependentIds) {
      if (this.outcomesByTaskId.has(dependentId)) {
        continue;
      }

      const previousRemaining = this.remainingDependencyCountByTaskId.get(dependentId) ?? 0;
      const nextRemaining = previousRemaining - 1;
      this.remainingDependencyCountByTaskId.set(dependentId, nextRemaining);

      if (nextRemaining === 0) {
        this.readyTaskHeap.push(dependentId);
      }
    }
  }

  private skipDependentsOf(failedTaskId: string): void {
    const directDependents = this.taskGraph.dependentsByTaskId.get(failedTaskId);

    if (directDependents === undefined || directDependents.length === 0) {
      return;
    }

    const skipQueue: string[] = [...directDependents];
    let queueHead = 0;

    while (queueHead < skipQueue.length) {
      const dependentId = skipQueue[queueHead]!;
      queueHead += 1;

      if (this.outcomesByTaskId.has(dependentId) || this.activeTaskIds.has(dependentId)) {
        continue;
      }

      this.settleTask({
        taskId: dependentId,
        status: 'skipped',
        attempts: 0,
      });

      const transitiveDependents = this.taskGraph.dependentsByTaskId.get(dependentId);

      if (transitiveDependents === undefined) {
        continue;
      }

      for (const nextDependentId of transitiveDependents) {
        if (!this.outcomesByTaskId.has(nextDependentId)) {
          skipQueue.push(nextDependentId);
        }
      }
    }
  }

  private cancelRun(): void {
    if (this.isCancelled) {
      return;
    }

    this.isCancelled = true;
    this.runAbortController.abort();
    this.cancelUnstartedTasks();
    this.checkExecutionComplete();
  }

  private cancelUnstartedTasks(): void {
    for (const taskId of this.taskGraph.topologicalOrder) {
      if (this.outcomesByTaskId.has(taskId) || this.activeTaskIds.has(taskId)) {
        continue;
      }

      this.settleTask({
        taskId,
        status: 'cancelled',
        attempts: 0,
      });
    }
  }

  private settleTask(outcome: TaskOutcome): void {
    if (this.outcomesByTaskId.has(outcome.taskId)) {
      return;
    }

    const frozenOutcome = Object.freeze(outcome);
    this.outcomesByTaskId.set(outcome.taskId, frozenOutcome);

    if (outcome.status === 'succeeded' || outcome.status === 'failed') {
      this.completionOrder.push(outcome.taskId);
    }

    this.emitLifecycleEvent({
      type: 'complete',
      taskId: outcome.taskId,
      status: outcome.status,
      attempts: outcome.attempts,
    });
  }

  private checkExecutionComplete(): void {
    if (this.activeTaskIds.size > 0) {
      return;
    }

    if (this.outcomesByTaskId.size < this.taskGraph.taskNodesById.size) {
      return;
    }

    if (this.resolveExecution !== undefined) {
      const resolve = this.resolveExecution;
      this.resolveExecution = undefined;
      resolve(this.buildSummary());
    }
  }

  private buildSummary(): TaskExecutionSummary {
    const outcomes: Record<string, TaskOutcome> = {};
    let allSucceeded = true;

    for (const taskId of this.taskGraph.topologicalOrder) {
      const outcome = this.outcomesByTaskId.get(taskId)!;

      if (outcome.status !== 'succeeded') {
        allSucceeded = false;
      }

      Object.defineProperty(outcomes, taskId, {
        value: outcome,
        enumerable: true,
        configurable: false,
        writable: false,
      });
    }

    return Object.freeze({
      succeeded: allSucceeded,
      outcomes: Object.freeze(outcomes),
      completionOrder: Object.freeze([...this.completionOrder]),
    });
  }
}

function validateConcurrency(concurrency: number | undefined): number {
  if (concurrency === undefined) {
    return Infinity;
  }

  if (concurrency === Infinity) {
    return Infinity;
  }

  if (typeof concurrency !== 'number' || !Number.isInteger(concurrency) || concurrency < 1) {
    throw new InvalidTaskConfigError(
      'concurrency',
      'must be Infinity or a positive integer >= 1',
    );
  }

  return concurrency;
}

function validateFailureMode(failureMode: TaskFailureMode | undefined): TaskFailureMode {
  if (failureMode === undefined) {
    return 'fail-fast';
  }

  if (typeof failureMode !== 'string' || !VALID_FAILURE_MODES.has(failureMode)) {
    throw new InvalidTaskConfigError(
      'failureMode',
      'must be "fail-fast" or "continue-on-error"',
    );
  }

  return failureMode;
}

function buildDependencyOutputs(
  dependencyIds: readonly string[],
  outputsByTaskId: ReadonlyMap<string, unknown>,
): Readonly<Record<string, unknown>> {
  const dependencyOutputs: Record<string, unknown> = {};

  for (const dependencyId of dependencyIds) {
    Object.defineProperty(dependencyOutputs, dependencyId, {
      value: outputsByTaskId.get(dependencyId),
      enumerable: true,
      configurable: false,
      writable: false,
    });
  }

  return Object.freeze(dependencyOutputs);
}

function waitForRetryDelay(delayMs: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(true);
  }

  return new Promise<boolean>((resolve) => {
    const onAbort = (): void => {
      clearTimeout(timerId);
      resolve(true);
    };

    const timerId = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(false);
    }, delayMs);

    signal.addEventListener('abort', onAbort, { once: true });
  });
}
