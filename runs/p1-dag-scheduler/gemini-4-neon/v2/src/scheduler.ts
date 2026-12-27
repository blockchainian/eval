import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import {
  TaskIdMinHeap,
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
} from './types.ts';

interface NormalizedTaskDefinition extends TaskDefinition<unknown> {
  readonly deps: readonly string[];
  readonly retry?: RetryPolicy;
}

interface EventListenerEntry {
  readonly listener: (event: RunEvent) => void;
}

interface RunExecutionConfig {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly defaultSignal: AbortSignal | undefined;
  readonly runSignal: AbortSignal | undefined;
  readonly emitEvent: (event: RunEvent) => void;
}

export class DagScheduler {
  private readonly concurrency: number;
  private readonly failureMode: FailureMode;
  private readonly defaultSignal: AbortSignal | undefined;
  private readonly tasksById: Map<string, NormalizedTaskDefinition> = new Map();
  private readonly eventListenerEntries: Set<EventListenerEntry> = new Set();

  constructor(options: SchedulerOptions = {}) {
    validateSchedulerOptions(options);

    this.concurrency = options.concurrency ?? Infinity;
    this.failureMode = options.failureMode ?? 'fail-fast';
    this.defaultSignal = options.signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskId(task.id);

    if (this.tasksById.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    if (task.retry !== undefined) {
      validateRetryPolicy(task.retry);
    }

    const normalizedTask = normalizeTaskDefinition(task);
    this.tasksById.set(normalizedTask.id, normalizedTask);

    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const listenerEntry: EventListenerEntry = { listener };
    this.eventListenerEntries.add(listenerEntry);

    return () => {
      this.eventListenerEntries.delete(listenerEntry);
    };
  }

  validate(): void {
    validateGraph(Array.from(this.tasksById.values()));
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    const taskSnapshot = Array.from(this.tasksById.values());
    validateGraph(taskSnapshot);

    if (taskSnapshot.length === 0) {
      return {
        succeeded: true,
        results: new Map(),
        order: [],
      };
    }

    return executeTaskGraph(taskSnapshot, {
      concurrency: this.concurrency,
      failureMode: this.failureMode,
      defaultSignal: this.defaultSignal,
      runSignal: signal,
      emitEvent: (event) => {
        this.emitEvent(event);
      },
    });
  }

  private emitEvent(event: RunEvent): void {
    const listenerSnapshot = Array.from(this.eventListenerEntries);

    for (const entry of listenerSnapshot) {
      if (!this.eventListenerEntries.has(entry)) {
        continue;
      }

      try {
        entry.listener(event);
      } catch {
        // Isolate listener failures so scheduler state remains consistent.
      }
    }
  }
}

function validateSchedulerOptions(options: SchedulerOptions): void {
  if (options.concurrency !== undefined) {
    const isValidConcurrency =
      options.concurrency === Infinity ||
      (Number.isInteger(options.concurrency) && options.concurrency >= 1);

    if (!isValidConcurrency) {
      throw new InvalidConfigError(
        'concurrency',
        'concurrency must be Infinity or a positive integer',
      );
    }
  }

  if (options.failureMode !== undefined) {
    const isValidFailureMode =
      options.failureMode === 'fail-fast' ||
      options.failureMode === 'continue-on-error';

    if (!isValidFailureMode) {
      throw new InvalidConfigError(
        'failureMode',
        'failureMode must be "fail-fast" or "continue-on-error"',
      );
    }
  }
}

function normalizeTaskDefinition<T>(
  task: TaskDefinition<T>,
): NormalizedTaskDefinition {
  const uniqueDepIds = task.deps ? Array.from(new Set(task.deps)) : [];
  const retryPolicy =
    task.retry !== undefined
      ? {
          maxRetries: task.retry.maxRetries,
          delayMs: task.retry.delayMs,
        }
      : undefined;

  return {
    id: task.id,
    deps: uniqueDepIds,
    retry: retryPolicy,
    run: task.run,
  };
}

function executeTaskGraph(
  tasks: readonly NormalizedTaskDefinition[],
  config: RunExecutionConfig,
): Promise<RunSummary> {
  const { concurrency, failureMode, defaultSignal, runSignal, emitEvent } = config;

  const taskById = new Map<string, NormalizedTaskDefinition>();
  const dependentsByTaskId = new Map<string, string[]>();
  const remainingDepCountByTaskId = new Map<string, number>();
  const readyTaskQueue = new TaskIdMinHeap();

  for (const task of tasks) {
    taskById.set(task.id, task);
    dependentsByTaskId.set(task.id, []);
  }

  for (const task of tasks) {
    remainingDepCountByTaskId.set(task.id, task.deps.length);

    if (task.deps.length === 0) {
      readyTaskQueue.push(task.id);
    } else {
      for (const depId of task.deps) {
        dependentsByTaskId.get(depId)?.push(task.id);
      }
    }
  }

  const resultByTaskId = new Map<string, TaskResult>();
  const settledOrder: string[] = [];
  const activeTaskIds = new Set<string>();
  const runAbortController = new AbortController();

  let isRunAborted = false;
  let isRunSettled = false;
  let succeededTaskCount = 0;
  let remainingUnsettledCount = tasks.length;

  // Handle pre-aborted external signals without invoking any task.
  if (defaultSignal?.aborted || runSignal?.aborted) {
    runAbortController.abort();

    for (const task of tasks) {
      resultByTaskId.set(task.id, {
        id: task.id,
        status: 'cancelled',
        attempts: 0,
      });
      emitEvent({
        type: 'task:complete',
        taskId: task.id,
        status: 'cancelled',
        attempts: 0,
      });
    }

    return Promise.resolve({
      succeeded: false,
      results: resultByTaskId,
      order: settledOrder,
    });
  }

  return new Promise<RunSummary>((resolveRun) => {
    const cleanupExternalSignals = (): void => {
      if (defaultSignal !== undefined) {
        defaultSignal.removeEventListener('abort', handleExternalAbort);
      }

      if (runSignal !== undefined && runSignal !== defaultSignal) {
        runSignal.removeEventListener('abort', handleExternalAbort);
      }
    };

    const finishRunIfDone = (): void => {
      if (isRunSettled) {
        return;
      }

      if (remainingUnsettledCount === 0 && activeTaskIds.size === 0) {
        isRunSettled = true;
        cleanupExternalSignals();
        resolveRun({
          succeeded: succeededTaskCount === tasks.length,
          results: resultByTaskId,
          order: settledOrder,
        });
      }
    };

    const recordTerminalResult = (taskId: string, result: TaskResult): void => {
      if (resultByTaskId.has(taskId)) {
        return;
      }

      resultByTaskId.set(taskId, result);
      remainingUnsettledCount -= 1;

      if (result.status === 'succeeded') {
        succeededTaskCount += 1;
      }

      if (result.status === 'succeeded' || result.status === 'failed') {
        settledOrder.push(taskId);
      }

      emitEvent({
        type: 'task:complete',
        taskId,
        status: result.status,
        attempts: result.attempts,
      });
    };

    const abortRun = (): void => {
      if (isRunAborted) {
        return;
      }

      isRunAborted = true;
      runAbortController.abort();

      for (const task of tasks) {
        if (!resultByTaskId.has(task.id) && !activeTaskIds.has(task.id)) {
          recordTerminalResult(task.id, {
            id: task.id,
            status: 'cancelled',
            attempts: 0,
          });
        }
      }

      finishRunIfDone();
    };

    const handleExternalAbort = (): void => {
      abortRun();
    };

    const skipTransitiveDependents = (failedTaskId: string): void => {
      const pendingSkipIds = [...(dependentsByTaskId.get(failedTaskId) ?? [])];
      let queueIndex = 0;

      while (queueIndex < pendingSkipIds.length) {
        const dependentId = pendingSkipIds[queueIndex];
        queueIndex += 1;

        if (dependentId === undefined || resultByTaskId.has(dependentId)) {
          continue;
        }

        recordTerminalResult(dependentId, {
          id: dependentId,
          status: 'skipped',
          attempts: 0,
        });

        const nextDependents = dependentsByTaskId.get(dependentId);
        if (nextDependents !== undefined) {
          for (const nextDependentId of nextDependents) {
            if (!resultByTaskId.has(nextDependentId)) {
              pendingSkipIds.push(nextDependentId);
            }
          }
        }
      }
    };

    const executeTask = async (task: NormalizedTaskDefinition): Promise<void> => {
      const directDepResults = new Map<string, unknown>();
      for (const depId of task.deps) {
        directDepResults.set(depId, resultByTaskId.get(depId)?.value);
      }

      const maxRetries = task.retry?.maxRetries ?? 0;
      const delayMs = task.retry?.delayMs ?? 0;
      let finalResult: TaskResult | undefined;

      for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
        if (runAbortController.signal.aborted) {
          finalResult = {
            id: task.id,
            status: 'cancelled',
            attempts: attempt - 1,
          };
          break;
        }

        emitEvent({
          type: 'task:start',
          taskId: task.id,
          attempt,
        });

        const taskContext: TaskContext = {
          taskId: task.id,
          attempt,
          signal: runAbortController.signal,
          results: directDepResults,
        };

        try {
          const taskValue = await task.run(taskContext);
          finalResult = {
            id: task.id,
            status: 'succeeded',
            attempts: attempt,
            value: taskValue,
          };
          break;
        } catch (taskError) {
          if (runAbortController.signal.aborted) {
            finalResult = {
              id: task.id,
              status: 'cancelled',
              attempts: attempt,
            };
            break;
          }

          if (attempt <= maxRetries) {
            emitEvent({
              type: 'task:retry',
              taskId: task.id,
              attempt,
              error: taskError,
            });

            if (runAbortController.signal.aborted) {
              finalResult = {
                id: task.id,
                status: 'cancelled',
                attempts: attempt,
              };
              break;
            }

            if (delayMs > 0) {
              const wasAbortedDuringDelay = await waitForRetryDelay(
                delayMs,
                runAbortController.signal,
              );

              if (wasAbortedDuringDelay) {
                finalResult = {
                  id: task.id,
                  status: 'cancelled',
                  attempts: attempt,
                };
                break;
              }
            }

            continue;
          }

          finalResult = {
            id: task.id,
            status: 'failed',
            attempts: attempt,
            error: taskError,
          };
          break;
        }
      }

      activeTaskIds.delete(task.id);

      const settledResult = finalResult ?? {
        id: task.id,
        status: 'cancelled',
        attempts: 0,
      };
      recordTerminalResult(task.id, settledResult);

      if (settledResult.status === 'succeeded') {
        if (!isRunAborted) {
          const dependents = dependentsByTaskId.get(task.id) ?? [];

          for (const dependentId of dependents) {
            if (resultByTaskId.has(dependentId)) {
              continue;
            }

            const remainingDeps =
              (remainingDepCountByTaskId.get(dependentId) ?? 0) - 1;
            remainingDepCountByTaskId.set(dependentId, remainingDeps);

            if (remainingDeps === 0) {
              readyTaskQueue.push(dependentId);
            }
          }
        }
      } else if (settledResult.status === 'failed') {
        if (failureMode === 'fail-fast') {
          abortRun();
        } else {
          skipTransitiveDependents(task.id);
        }
      }

      if (!isRunAborted) {
        dispatchReadyTasks();
      }

      finishRunIfDone();
    };

    const dispatchReadyTasks = (): void => {
      while (
        !isRunAborted &&
        activeTaskIds.size < concurrency &&
        readyTaskQueue.size > 0
      ) {
        const nextTaskId = readyTaskQueue.pop();
        if (nextTaskId === undefined || resultByTaskId.has(nextTaskId)) {
          continue;
        }

        const nextTask = taskById.get(nextTaskId);
        if (nextTask === undefined) {
          continue;
        }

        activeTaskIds.add(nextTask.id);
        void executeTask(nextTask);
      }
    };

    if (defaultSignal !== undefined) {
      defaultSignal.addEventListener('abort', handleExternalAbort, { once: true });
    }

    if (runSignal !== undefined && runSignal !== defaultSignal) {
      runSignal.addEventListener('abort', handleExternalAbort, { once: true });
    }

    dispatchReadyTasks();
  });
}

function waitForRetryDelay(
  delayMs: number,
  signal: AbortSignal,
): Promise<boolean> {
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
