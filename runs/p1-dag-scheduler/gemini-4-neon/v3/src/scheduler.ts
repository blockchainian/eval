import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import {
  MinStringHeap,
  deduplicateDeps,
  validateGraph,
  validateRetryPolicy,
  validateTaskId,
} from './graph.ts';
import type {
  FailureMode,
  RetryPolicy,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
  TaskStatus,
} from './types.ts';

interface NormalizedTask extends TaskDefinition<unknown> {
  readonly deps: readonly string[];
  readonly maxRetries: number;
  readonly delayMs: number;
}

interface ListenerEntry {
  readonly listener: (event: RunEvent) => void;
}

function delayWithAbort(delayMs: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }

  if (delayMs <= 0) {
    return Promise.resolve(true);
  }

  return new Promise<boolean>((resolve) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      resolve(false);
    };

    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(true);
    }, delayMs);

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export class DagScheduler {
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly optionsSignal: AbortSignal | undefined;
  private readonly tasks: NormalizedTask[] = [];
  private readonly taskIds = new Set<string>();
  private readonly listeners = new Set<ListenerEntry>();

  constructor(options?: SchedulerOptions) {
    const concurrency = options?.concurrency ?? Infinity;
    if (
      concurrency !== Infinity &&
      (typeof concurrency !== 'number' || !Number.isInteger(concurrency) || concurrency < 1)
    ) {
      throw new InvalidConfigError(
        'concurrency',
        'concurrency must be Infinity or a positive integer >= 1',
      );
    }

    const failureMode = options?.failureMode ?? 'fail-fast';
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError(
        'failureMode',
        'failureMode must be "fail-fast" or "continue-on-error"',
      );
    }

    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.optionsSignal = options?.signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskId(task.id);

    if (this.taskIds.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    let copiedRetry: RetryPolicy | undefined;
    if (task.retry !== undefined) {
      validateRetryPolicy(task.retry);
      copiedRetry = {
        maxRetries: task.retry.maxRetries,
        delayMs: task.retry.delayMs,
      };
    }

    const normalizedTask: NormalizedTask = {
      id: task.id,
      deps: deduplicateDeps(task.deps),
      retry: copiedRetry,
      maxRetries: copiedRetry?.maxRetries ?? 0,
      delayMs: copiedRetry?.delayMs ?? 0,
      run: task.run,
    };

    this.tasks.push(normalizedTask);
    this.taskIds.add(task.id);
    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const entry: ListenerEntry = { listener };
    this.listeners.add(entry);

    return () => {
      this.listeners.delete(entry);
    };
  }

  validate(): void {
    validateGraph(this.tasks);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    const tasksSnapshot = [...this.tasks];
    validateGraph(tasksSnapshot);

    if (tasksSnapshot.length === 0) {
      return {
        succeeded: true,
        results: new Map<string, TaskResult>(),
        order: [],
      };
    }

    const taskById = new Map<string, NormalizedTask>();
    const remainingDeps = new Map<string, number>();
    const dependents = new Map<string, string[]>();
    const statusById = new Map<string, TaskStatus>();
    const results = new Map<string, TaskResult>();
    const values = new Map<string, unknown>();
    const order: string[] = [];

    for (const task of tasksSnapshot) {
      taskById.set(task.id, task);
      remainingDeps.set(task.id, task.deps.length);
      dependents.set(task.id, []);
      statusById.set(task.id, 'pending');
    }

    for (const task of tasksSnapshot) {
      for (const depId of task.deps) {
        dependents.get(depId)!.push(task.id);
      }
    }

    // Handle pre-aborted external signals before starting any task.
    if (this.optionsSignal?.aborted || signal?.aborted) {
      for (const task of tasksSnapshot) {
        statusById.set(task.id, 'cancelled');
        results.set(task.id, {
          id: task.id,
          status: 'cancelled',
          attempts: 0,
        });
        this.emit({
          type: 'task:complete',
          taskId: task.id,
          status: 'cancelled',
          attempts: 0,
        });
      }

      return {
        succeeded: false,
        results,
        order,
      };
    }

    const readyQueue = new MinStringHeap();
    for (const task of tasksSnapshot) {
      if (remainingDeps.get(task.id) === 0) {
        readyQueue.push(task.id);
      }
    }

    const runAbortController = new AbortController();
    const totalTasks = tasksSnapshot.length;
    let activeCount = 0;
    let settledCount = 0;
    let succeededCount = 0;
    let isDispatching = false;
    let isFinished = false;
    let resolveRun!: (summary: RunSummary) => void;

    const runPromise = new Promise<RunSummary>((resolve) => {
      resolveRun = resolve;
    });

    const checkCompletion = (): void => {
      if (!isFinished && settledCount === totalTasks && activeCount === 0) {
        isFinished = true;
        resolveRun({
          succeeded: succeededCount === totalTasks,
          results,
          order,
        });
      }
    };

    const cancelAllPendingTasks = (): void => {
      for (const task of tasksSnapshot) {
        if (statusById.get(task.id) !== 'pending') {
          continue;
        }

        statusById.set(task.id, 'cancelled');
        results.set(task.id, {
          id: task.id,
          status: 'cancelled',
          attempts: 0,
        });
        settledCount += 1;
        this.emit({
          type: 'task:complete',
          taskId: task.id,
          status: 'cancelled',
          attempts: 0,
        });
      }
    };

    let isAborting = false;

    const abortRun = (reason?: unknown): void => {
      if (isAborting) {
        return;
      }
      isAborting = true;
      if (!runAbortController.signal.aborted) {
        runAbortController.abort(reason);
      }
      cancelAllPendingTasks();
      checkCompletion();
    };

    const skipTransitiveDependents = (failedTaskId: string): void => {
      const queue: string[] = [...dependents.get(failedTaskId)!];
      let head = 0;

      while (head < queue.length) {
        const dependentId = queue[head]!;
        head += 1;

        if (statusById.get(dependentId) !== 'pending') {
          continue;
        }

        statusById.set(dependentId, 'skipped');
        results.set(dependentId, {
          id: dependentId,
          status: 'skipped',
          attempts: 0,
        });
        settledCount += 1;
        this.emit({
          type: 'task:complete',
          taskId: dependentId,
          status: 'skipped',
          attempts: 0,
        });

        for (const nextDependentId of dependents.get(dependentId)!) {
          if (statusById.get(nextDependentId) === 'pending') {
            queue.push(nextDependentId);
          }
        }
      }
    };

    const buildDependencyResults = (task: NormalizedTask): ReadonlyMap<string, unknown> => {
      const depResults = new Map<string, unknown>();
      for (const depId of task.deps) {
        depResults.set(depId, values.get(depId));
      }
      return depResults;
    };

    const executeTask = async (task: NormalizedTask): Promise<void> => {
      let attempt = 1;

      while (true) {
        const ctx: TaskContext = {
          taskId: task.id,
          attempt,
          signal: runAbortController.signal,
          results: buildDependencyResults(task),
        };

        this.emit({
          type: 'task:start',
          taskId: task.id,
          attempt,
        });

        try {
          const value = await task.run(ctx);

          // Update state before emitting events so listeners see consistent state.
          activeCount -= 1;
          statusById.set(task.id, 'succeeded');
          values.set(task.id, value);
          results.set(task.id, {
            id: task.id,
            status: 'succeeded',
            attempts: attempt,
            value,
          });
          order.push(task.id);
          settledCount += 1;
          succeededCount += 1;

          this.emit({
            type: 'task:complete',
            taskId: task.id,
            status: 'succeeded',
            attempts: attempt,
          });

          if (!runAbortController.signal.aborted) {
            for (const dependentId of dependents.get(task.id)!) {
              if (statusById.get(dependentId) !== 'pending') {
                continue;
              }
              const nextDegree = remainingDeps.get(dependentId)! - 1;
              remainingDeps.set(dependentId, nextDegree);
              if (nextDegree === 0) {
                readyQueue.push(dependentId);
              }
            }
          }

          dispatchReadyTasks();
          return;
        } catch (error) {
          if (runAbortController.signal.aborted) {
            activeCount -= 1;
            statusById.set(task.id, 'cancelled');
            results.set(task.id, {
              id: task.id,
              status: 'cancelled',
              attempts: attempt,
            });
            settledCount += 1;

            this.emit({
              type: 'task:complete',
              taskId: task.id,
              status: 'cancelled',
              attempts: attempt,
            });

            dispatchReadyTasks();
            return;
          }

          if (attempt <= task.maxRetries) {
            this.emit({
              type: 'task:retry',
              taskId: task.id,
              attempt,
              error,
            });

            const completedDelay = await delayWithAbort(task.delayMs, runAbortController.signal);
            if (!completedDelay || runAbortController.signal.aborted) {
              activeCount -= 1;
              statusById.set(task.id, 'cancelled');
              results.set(task.id, {
                id: task.id,
                status: 'cancelled',
                attempts: attempt,
              });
              settledCount += 1;

              this.emit({
                type: 'task:complete',
                taskId: task.id,
                status: 'cancelled',
                attempts: attempt,
              });

              dispatchReadyTasks();
              return;
            }

            attempt += 1;
            continue;
          }

          // Retries exhausted without prior abort: settle as failed.
          activeCount -= 1;
          statusById.set(task.id, 'failed');
          results.set(task.id, {
            id: task.id,
            status: 'failed',
            attempts: attempt,
            error,
          });
          order.push(task.id);
          settledCount += 1;

          this.emit({
            type: 'task:complete',
            taskId: task.id,
            status: 'failed',
            attempts: attempt,
          });

          if (this.failureMode === 'fail-fast') {
            abortRun(error);
          } else {
            skipTransitiveDependents(task.id);
          }

          dispatchReadyTasks();
          return;
        }
      }
    };

    const dispatchReadyTasks = (): void => {
      if (isDispatching) {
        return;
      }

      isDispatching = true;
      try {
        while (
          !runAbortController.signal.aborted &&
          activeCount < this.concurrency &&
          readyQueue.size > 0
        ) {
          const nextTaskId = readyQueue.pop()!;
          if (statusById.get(nextTaskId) !== 'pending') {
            continue;
          }

          const task = taskById.get(nextTaskId)!;
          statusById.set(nextTaskId, 'running');
          activeCount += 1;
          void executeTask(task);
        }
      } finally {
        isDispatching = false;
      }

      checkCompletion();
    };

    const onOptionsSignalAbort = (): void => {
      abortRun(this.optionsSignal?.reason);
    };
    const onRunSignalAbort = (): void => {
      abortRun(signal?.reason);
    };

    this.optionsSignal?.addEventListener('abort', onOptionsSignalAbort, { once: true });
    if (signal && signal !== this.optionsSignal) {
      signal.addEventListener('abort', onRunSignalAbort, { once: true });
    }

    try {
      dispatchReadyTasks();
      return await runPromise;
    } finally {
      this.optionsSignal?.removeEventListener('abort', onOptionsSignalAbort);
      if (signal && signal !== this.optionsSignal) {
        signal.removeEventListener('abort', onRunSignalAbort);
      }
    }
  }

  private emit(event: RunEvent): void {
    const snapshot = Array.from(this.listeners);
    for (const entry of snapshot) {
      if (!this.listeners.has(entry)) {
        continue;
      }
      try {
        entry.listener(event);
      } catch {
        // Isolate listener exceptions so scheduler state remains consistent.
      }
    }
  }
}
