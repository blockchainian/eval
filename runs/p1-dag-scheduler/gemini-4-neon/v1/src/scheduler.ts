import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import {
  compareTaskIds,
  MinTaskIdHeap,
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

interface RegisteredTask {
  readonly id: string;
  readonly deps: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: (ctx: TaskContext) => Promise<unknown> | unknown;
}

type EventListener = (event: RunEvent) => void;

function validateConcurrency(concurrency: unknown): number {
  if (concurrency === undefined) {
    return Infinity;
  }

  if (concurrency === Infinity) {
    return Infinity;
  }

  if (typeof concurrency === 'number' && Number.isInteger(concurrency) && concurrency >= 1) {
    return concurrency;
  }

  throw new InvalidConfigError('concurrency', 'concurrency must be Infinity or a positive integer');
}

function validateFailureMode(failureMode: unknown): FailureMode {
  if (failureMode === undefined) {
    return 'fail-fast';
  }

  if (failureMode === 'fail-fast' || failureMode === 'continue-on-error') {
    return failureMode;
  }

  throw new InvalidConfigError('failureMode', 'failureMode must be "fail-fast" or "continue-on-error"');
}

function waitForRetryDelay(delayMs: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }

  if (delayMs === 0) {
    return Promise.resolve(true);
  }

  return new Promise<boolean>((resolve) => {
    const onAbort = (): void => {
      clearTimeout(timerId);
      resolve(false);
    };

    const timerId = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(true);
    }, delayMs);

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export class DagScheduler {
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal?: AbortSignal;
  readonly #tasks: RegisteredTask[] = [];
  readonly #taskIds = new Set<string>();
  readonly #listeners = new Set<EventListener>();

  constructor(options?: SchedulerOptions) {
    this.#concurrency = validateConcurrency(options?.concurrency);
    this.#failureMode = validateFailureMode(options?.failureMode);
    this.#signal = options?.signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskId(task.id);

    if (this.#taskIds.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    validateRetryPolicy(task.retry);

    const deduplicatedDeps = task.deps ? Array.from(new Set(task.deps)) : [];
    const retrySnapshot = task.retry
      ? {
          maxRetries: task.retry.maxRetries,
          ...(task.retry.delayMs !== undefined ? { delayMs: task.retry.delayMs } : {}),
        }
      : undefined;

    this.#taskIds.add(task.id);
    this.#tasks.push({
      id: task.id,
      deps: deduplicatedDeps,
      ...(retrySnapshot !== undefined ? { retry: retrySnapshot } : {}),
      run: task.run,
    });

    return this;
  }

  onEvent(listener: EventListener): () => void {
    this.#listeners.add(listener);

    return () => {
      this.#listeners.delete(listener);
    };
  }

  validate(): void {
    validateGraph(this.#tasks);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    const taskSnapshot = [...this.#tasks];
    validateGraph(taskSnapshot);

    if (taskSnapshot.length === 0) {
      return {
        succeeded: true,
        results: new Map<string, TaskResult>(),
        order: [],
      };
    }

    const totalTasks = taskSnapshot.length;
    const taskById = new Map<string, RegisteredTask>();
    const dependentsById = new Map<string, string[]>();
    const remainingDepsById = new Map<string, number>();
    const statusById = new Map<string, TaskStatus>();
    const pendingTaskIds = new Set<string>();
    const results = new Map<string, TaskResult>();
    const valuesById = new Map<string, unknown>();
    const order: string[] = [];
    const readyHeap = new MinTaskIdHeap();

    for (const task of taskSnapshot) {
      taskById.set(task.id, task);
      dependentsById.set(task.id, []);
      remainingDepsById.set(task.id, task.deps.length);
      statusById.set(task.id, 'pending');
      pendingTaskIds.add(task.id);
    }

    for (const task of taskSnapshot) {
      for (const depId of task.deps) {
        dependentsById.get(depId)!.push(task.id);
      }

      if (task.deps.length === 0) {
        readyHeap.push(task.id);
      }
    }

    const runController = new AbortController();
    const externalSignals: AbortSignal[] = [];

    if (this.#signal !== undefined) {
      externalSignals.push(this.#signal);
    }

    if (signal !== undefined && signal !== this.#signal) {
      externalSignals.push(signal);
    }

    const preAbortedSignal = externalSignals.find((candidate) => candidate.aborted);

    if (preAbortedSignal !== undefined) {
      runController.abort(preAbortedSignal.reason);

      const sortedIds = [...pendingTaskIds].sort(compareTaskIds);
      for (const taskId of sortedIds) {
        results.set(taskId, {
          id: taskId,
          status: 'cancelled',
          attempts: 0,
        });
        this.#emit({
          type: 'task:complete',
          taskId,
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

    return new Promise<RunSummary>((resolveRun) => {
      let activeCount = 0;
      let settledCount = 0;
      let succeededCount = 0;
      let abortHandled = false;
      let resolved = false;
      let isDispatching = false;

      const externalAbortHandlers: Array<{
        readonly signal: AbortSignal;
        readonly handler: () => void;
      }> = [];

      const cleanupExternalSignals = (): void => {
        for (const entry of externalAbortHandlers) {
          entry.signal.removeEventListener('abort', entry.handler);
        }
        externalAbortHandlers.length = 0;
      };

      const finishRunIfDone = (): void => {
        if (resolved) {
          return;
        }

        if (settledCount === totalTasks && activeCount === 0) {
          resolved = true;
          cleanupExternalSignals();
          resolveRun({
            succeeded: succeededCount === totalTasks,
            results,
            order,
          });
        }
      };

      const cancelPendingTasks = (): void => {
        const remainingIds = [...pendingTaskIds].sort(compareTaskIds);
        pendingTaskIds.clear();
        readyHeap.clear();

        for (const taskId of remainingIds) {
          if (statusById.get(taskId) !== 'pending') {
            continue;
          }

          statusById.set(taskId, 'cancelled');
          results.set(taskId, {
            id: taskId,
            status: 'cancelled',
            attempts: 0,
          });
          settledCount += 1;

          this.#emit({
            type: 'task:complete',
            taskId,
            status: 'cancelled',
            attempts: 0,
          });
        }
      };

      const abortRun = (reason?: unknown): void => {
        if (abortHandled) {
          return;
        }

        abortHandled = true;

        if (!runController.signal.aborted) {
          runController.abort(reason);
        }

        cancelPendingTasks();
        finishRunIfDone();
      };

      const skipTransitiveDependents = (failedTaskId: string): void => {
        const queue: string[] = [...dependentsById.get(failedTaskId)!];
        let cursor = 0;

        while (cursor < queue.length) {
          const dependentId = queue[cursor]!;
          cursor += 1;

          if (statusById.get(dependentId) !== 'pending') {
            continue;
          }

          statusById.set(dependentId, 'skipped');
          pendingTaskIds.delete(dependentId);
          results.set(dependentId, {
            id: dependentId,
            status: 'skipped',
            attempts: 0,
          });
          settledCount += 1;

          this.#emit({
            type: 'task:complete',
            taskId: dependentId,
            status: 'skipped',
            attempts: 0,
          });

          for (const nextDependentId of dependentsById.get(dependentId)!) {
            if (statusById.get(nextDependentId) === 'pending') {
              queue.push(nextDependentId);
            }
          }
        }
      };

      const settleRunningTask = (result: TaskResult): void => {
        activeCount -= 1;
        statusById.set(result.id, result.status);
        results.set(result.id, result);
        settledCount += 1;

        if (result.status === 'succeeded') {
          succeededCount += 1;
          valuesById.set(result.id, result.value);
          order.push(result.id);
        } else if (result.status === 'failed') {
          order.push(result.id);
        }

        this.#emit({
          type: 'task:complete',
          taskId: result.id,
          status: result.status,
          attempts: result.attempts,
        });

        if (result.status === 'succeeded') {
          if (!runController.signal.aborted) {
            for (const dependentId of dependentsById.get(result.id)!) {
              if (statusById.get(dependentId) !== 'pending') {
                continue;
              }

              const updatedRemaining = remainingDepsById.get(dependentId)! - 1;
              remainingDepsById.set(dependentId, updatedRemaining);

              if (updatedRemaining === 0) {
                readyHeap.push(dependentId);
              }
            }
          }
        } else if (result.status === 'failed') {
          if (this.#failureMode === 'fail-fast') {
            abortRun(result.error);
          } else {
            skipTransitiveDependents(result.id);
          }
        }

        if (!runController.signal.aborted) {
          dispatchReadyTasks();
        }

        finishRunIfDone();
      };

      const executeTask = async (task: RegisteredTask): Promise<void> => {
        const directDepResults = new Map<string, unknown>();

        for (const depId of task.deps) {
          directDepResults.set(depId, valuesById.get(depId));
        }

        const maxRetries = task.retry?.maxRetries ?? 0;
        const delayMs = task.retry?.delayMs ?? 0;
        let attempt = 0;

        while (true) {
          if (runController.signal.aborted) {
            settleRunningTask({
              id: task.id,
              status: 'cancelled',
              attempts: attempt,
            });
            return;
          }

          attempt += 1;
          this.#emit({
            type: 'task:start',
            taskId: task.id,
            attempt,
          });

          const context: TaskContext = {
            taskId: task.id,
            attempt,
            signal: runController.signal,
            results: directDepResults,
          };

          try {
            const value = await task.run(context);
            settleRunningTask({
              id: task.id,
              status: 'succeeded',
              attempts: attempt,
              value,
            });
            return;
          } catch (error) {
            if (runController.signal.aborted) {
              settleRunningTask({
                id: task.id,
                status: 'cancelled',
                attempts: attempt,
              });
              return;
            }

            if (attempt <= maxRetries) {
              this.#emit({
                type: 'task:retry',
                taskId: task.id,
                attempt,
                error,
              });

              const shouldContinue = await waitForRetryDelay(delayMs, runController.signal);

              if (!shouldContinue || runController.signal.aborted) {
                settleRunningTask({
                  id: task.id,
                  status: 'cancelled',
                  attempts: attempt,
                });
                return;
              }

              continue;
            }

            settleRunningTask({
              id: task.id,
              status: 'failed',
              attempts: attempt,
              error,
            });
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
            !runController.signal.aborted &&
            activeCount < this.#concurrency &&
            readyHeap.size > 0
          ) {
            const nextTaskId = readyHeap.pop()!;

            if (statusById.get(nextTaskId) !== 'pending') {
              continue;
            }

            statusById.set(nextTaskId, 'running');
            pendingTaskIds.delete(nextTaskId);
            activeCount += 1;

            void executeTask(taskById.get(nextTaskId)!);
          }
        } finally {
          isDispatching = false;
        }
      };

      for (const externalSignal of externalSignals) {
        const handler = (): void => {
          abortRun(externalSignal.reason);
        };
        externalAbortHandlers.push({ signal: externalSignal, handler });
        externalSignal.addEventListener('abort', handler, { once: true });
      }

      dispatchReadyTasks();
      finishRunIfDone();
    });
  }

  #emit(event: RunEvent): void {
    const listenerSnapshot = [...this.#listeners];

    for (const listener of listenerSnapshot) {
      if (!this.#listeners.has(listener)) {
        continue;
      }

      try {
        listener(event);
      } catch {
        // Isolate observer failures so they cannot corrupt scheduler state.
      }
    }
  }
}
