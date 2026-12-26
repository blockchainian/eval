import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import {
  StringMinHeap,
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

interface StoredTask {
  readonly id: string;
  readonly deps: readonly string[];
  readonly retry?: RetryPolicy;
  readonly run: (ctx: TaskContext) => Promise<unknown> | unknown;
}

interface ListenerEntry {
  readonly fn: (event: RunEvent) => void;
}

function waitWithAbort(delayMs: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }

  if (delayMs <= 0) {
    return Promise.resolve(true);
  }

  return new Promise<boolean>((resolve) => {
    const onAbort = () => {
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
  private readonly signal: AbortSignal | undefined;
  private readonly tasks: StoredTask[] = [];
  private readonly taskIds = new Set<string>();
  private readonly listeners = new Set<ListenerEntry>();

  constructor(options?: SchedulerOptions) {
    const concurrency = options?.concurrency ?? Infinity;
    const failureMode = options?.failureMode ?? 'fail-fast';

    if (
      concurrency !== Infinity &&
      (typeof concurrency !== 'number' || !Number.isInteger(concurrency) || concurrency < 1)
    ) {
      throw new InvalidConfigError(
        'concurrency',
        'Concurrency must be Infinity or a positive integer'
      );
    }

    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError(
        'failureMode',
        'Failure mode must be "fail-fast" or "continue-on-error"'
      );
    }

    this.concurrency = concurrency;
    this.failureMode = failureMode;
    this.signal = options?.signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskId(task.id);

    if (this.taskIds.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    validateRetryPolicy(task.retry);

    const uniqueDeps = task.deps ? [...new Set(task.deps)] : [];
    const retryCopy: RetryPolicy | undefined = task.retry
      ? task.retry.delayMs !== undefined
        ? { maxRetries: task.retry.maxRetries, delayMs: task.retry.delayMs }
        : { maxRetries: task.retry.maxRetries }
      : undefined;

    const storedTask: StoredTask = retryCopy
      ? { id: task.id, deps: uniqueDeps, retry: retryCopy, run: task.run }
      : { id: task.id, deps: uniqueDeps, run: task.run };

    this.tasks.push(storedTask);
    this.taskIds.add(task.id);

    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const entry: ListenerEntry = { fn: listener };
    this.listeners.add(entry);

    return () => {
      this.listeners.delete(entry);
    };
  }

  validate(): void {
    validateGraph(this.tasks);
  }

  private emit(event: RunEvent): void {
    const snapshot = [...this.listeners];

    for (const entry of snapshot) {
      if (!this.listeners.has(entry)) {
        continue;
      }

      try {
        entry.fn(event);
      } catch {
        // Isolate listener errors so scheduler state remains consistent.
      }
    }
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const tasks = [...this.tasks];

    if (tasks.length === 0) {
      return {
        succeeded: true,
        results: new Map<string, TaskResult>(),
        order: [],
      };
    }

    const runController = new AbortController();
    const results = new Map<string, TaskResult>();
    const order: string[] = [];

    // Handle pre-aborted external signals before starting any task.
    if (this.signal?.aborted || signal?.aborted) {
      runController.abort();

      for (const task of tasks) {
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

    // Build per-run dependency graph and state.
    const taskById = new Map<string, StoredTask>();
    const dependentsByTask = new Map<string, string[]>();
    const remainingDepCounts = new Map<string, number>();
    const taskStatuses = new Map<string, TaskStatus>();
    const completedValues = new Map<string, unknown>();
    const readyQueue = new StringMinHeap();

    for (const task of tasks) {
      taskById.set(task.id, task);
      dependentsByTask.set(task.id, []);
      taskStatuses.set(task.id, 'pending');
    }

    for (const task of tasks) {
      remainingDepCounts.set(task.id, task.deps.length);

      for (const depId of task.deps) {
        dependentsByTask.get(depId)!.push(task.id);
      }

      if (task.deps.length === 0) {
        readyQueue.push(task.id);
      }
    }

    let inFlightCount = 0;
    let unsettledCount = tasks.length;
    let runAborted = false;

    return new Promise<RunSummary>((resolve) => {
      let resolved = false;

      const cleanupAbortListeners = () => {
        this.signal?.removeEventListener('abort', onExternalAbort);
        signal?.removeEventListener('abort', onExternalAbort);
      };

      const finishIfDone = () => {
        if (resolved || inFlightCount > 0 || unsettledCount > 0) {
          return;
        }

        resolved = true;
        cleanupAbortListeners();

        let allSucceeded = true;
        for (const task of tasks) {
          if (results.get(task.id)?.status !== 'succeeded') {
            allSucceeded = false;
            break;
          }
        }

        resolve({
          succeeded: allSucceeded,
          results,
          order,
        });
      };

      const cancelAllPendingTasks = () => {
        readyQueue.clear();

        for (const task of tasks) {
          if (taskStatuses.get(task.id) === 'pending') {
            taskStatuses.set(task.id, 'cancelled');
            unsettledCount -= 1;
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
        }
      };

      const triggerAbort = () => {
        if (runAborted) {
          return;
        }

        runAborted = true;
        runController.abort();
        cancelAllPendingTasks();
        finishIfDone();
      };

      const onExternalAbort = () => {
        triggerAbort();
      };

      this.signal?.addEventListener('abort', onExternalAbort, { once: true });
      signal?.addEventListener('abort', onExternalAbort, { once: true });

      const skipDependents = (failedTaskId: string) => {
        const queue: string[] = [failedTaskId];
        let head = 0;

        while (head < queue.length) {
          const currentId = queue[head]!;
          head += 1;

          const dependents = dependentsByTask.get(currentId) ?? [];
          for (const depTaskId of dependents) {
            if (taskStatuses.get(depTaskId) === 'pending') {
              taskStatuses.set(depTaskId, 'skipped');
              unsettledCount -= 1;
              results.set(depTaskId, {
                id: depTaskId,
                status: 'skipped',
                attempts: 0,
              });
              this.emit({
                type: 'task:complete',
                taskId: depTaskId,
                status: 'skipped',
                attempts: 0,
              });
              queue.push(depTaskId);
            }
          }
        }
      };

      const executeTask = async (task: StoredTask) => {
        const directDepResults = new Map<string, unknown>();
        for (const depId of task.deps) {
          directDepResults.set(depId, completedValues.get(depId));
        }

        const maxRetries = task.retry?.maxRetries ?? 0;
        const delayMs = task.retry?.delayMs ?? 0;
        let attempts = 0;

        for (let attempt = 1; ; attempt += 1) {
          if (runAborted) {
            taskStatuses.set(task.id, 'cancelled');
            inFlightCount -= 1;
            unsettledCount -= 1;
            results.set(task.id, {
              id: task.id,
              status: 'cancelled',
              attempts,
            });
            this.emit({
              type: 'task:complete',
              taskId: task.id,
              status: 'cancelled',
              attempts,
            });
            finishIfDone();
            return;
          }

          attempts = attempt;
          this.emit({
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

            taskStatuses.set(task.id, 'succeeded');
            completedValues.set(task.id, value);
            inFlightCount -= 1;
            unsettledCount -= 1;
            results.set(task.id, {
              id: task.id,
              status: 'succeeded',
              attempts,
              value,
            });
            order.push(task.id);
            this.emit({
              type: 'task:complete',
              taskId: task.id,
              status: 'succeeded',
              attempts,
            });

            if (!runAborted) {
              const dependents = dependentsByTask.get(task.id) ?? [];
              for (const depTaskId of dependents) {
                if (taskStatuses.get(depTaskId) === 'pending') {
                  const nextRemaining = (remainingDepCounts.get(depTaskId) ?? 1) - 1;
                  remainingDepCounts.set(depTaskId, nextRemaining);

                  if (nextRemaining === 0) {
                    readyQueue.push(depTaskId);
                  }
                }
              }

              dispatch();
            }

            finishIfDone();
            return;
          } catch (error) {
            if (runAborted) {
              taskStatuses.set(task.id, 'cancelled');
              inFlightCount -= 1;
              unsettledCount -= 1;
              results.set(task.id, {
                id: task.id,
                status: 'cancelled',
                attempts,
              });
              this.emit({
                type: 'task:complete',
                taskId: task.id,
                status: 'cancelled',
                attempts,
              });
              finishIfDone();
              return;
            }

            if (attempt <= maxRetries) {
              this.emit({
                type: 'task:retry',
                taskId: task.id,
                attempt,
                error,
              });

              if (runAborted) {
                taskStatuses.set(task.id, 'cancelled');
                inFlightCount -= 1;
                unsettledCount -= 1;
                results.set(task.id, {
                  id: task.id,
                  status: 'cancelled',
                  attempts,
                });
                this.emit({
                  type: 'task:complete',
                  taskId: task.id,
                  status: 'cancelled',
                  attempts,
                });
                finishIfDone();
                return;
              }

              const completedDelay = await waitWithAbort(delayMs, runController.signal);
              if (!completedDelay || runAborted) {
                taskStatuses.set(task.id, 'cancelled');
                inFlightCount -= 1;
                unsettledCount -= 1;
                results.set(task.id, {
                  id: task.id,
                  status: 'cancelled',
                  attempts,
                });
                this.emit({
                  type: 'task:complete',
                  taskId: task.id,
                  status: 'cancelled',
                  attempts,
                });
                finishIfDone();
                return;
              }

              continue;
            }

            // Retries exhausted; task fails.
            taskStatuses.set(task.id, 'failed');
            inFlightCount -= 1;
            unsettledCount -= 1;
            results.set(task.id, {
              id: task.id,
              status: 'failed',
              attempts,
              error,
            });
            order.push(task.id);
            this.emit({
              type: 'task:complete',
              taskId: task.id,
              status: 'failed',
              attempts,
            });

            if (this.failureMode === 'fail-fast') {
              triggerAbort();
            } else {
              skipDependents(task.id);
              dispatch();
            }

            finishIfDone();
            return;
          }
        }
      };

      const dispatch = () => {
        while (!runAborted && inFlightCount < this.concurrency && readyQueue.size > 0) {
          const nextTaskId = readyQueue.pop();
          if (nextTaskId === undefined) {
            break;
          }

          if (taskStatuses.get(nextTaskId) !== 'pending') {
            continue;
          }

          const task = taskById.get(nextTaskId);
          if (!task) {
            continue;
          }

          taskStatuses.set(nextTaskId, 'running');
          inFlightCount += 1;
          void executeTask(task);
        }
      };

      dispatch();
      finishIfDone();
    });
  }
}
