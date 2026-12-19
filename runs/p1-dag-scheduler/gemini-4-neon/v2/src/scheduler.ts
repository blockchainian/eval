import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import {
  MinTaskHeap,
  compareTaskIds,
  deduplicateDeps,
  validateGraph,
  validateRetryPolicy,
  validateTaskId,
} from './graph.ts';
import type {
  FailureMode,
  RunEvent,
  RunSummary,
  SchedulerOptions,
  TaskContext,
  TaskDefinition,
  TaskResult,
  TaskStatus,
} from './types.ts';

interface EventListenerEntry {
  readonly listener: (event: RunEvent) => void;
}

function waitWithAbort(delayMs: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }

  if (delayMs === 0) {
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
  private readonly signal: AbortSignal | undefined;
  private readonly tasks: TaskDefinition[] = [];
  private readonly taskIds = new Set<string>();
  private readonly listeners = new Set<EventListenerEntry>();

  constructor(options?: SchedulerOptions) {
    const concurrency = options?.concurrency ?? Infinity;
    if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
      throw new InvalidConfigError(
        'concurrency',
        'concurrency must be Infinity or a positive integer'
      );
    }

    const failureMode = options?.failureMode ?? 'fail-fast';
    if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
      throw new InvalidConfigError(
        'failureMode',
        'failureMode must be "fail-fast" or "continue-on-error"'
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

    if (task.retry !== undefined) {
      validateRetryPolicy(task.retry);
    }

    const normalizedTask: TaskDefinition = {
      id: task.id,
      deps: deduplicateDeps(task.deps),
      retry:
        task.retry !== undefined
          ? {
              maxRetries: task.retry.maxRetries,
              ...(task.retry.delayMs !== undefined ? { delayMs: task.retry.delayMs } : {}),
            }
          : undefined,
      run: task.run,
    };

    this.taskIds.add(task.id);
    this.tasks.push(normalizedTask);
    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const entry: EventListenerEntry = { listener };
    this.listeners.add(entry);

    return () => {
      this.listeners.delete(entry);
    };
  }

  validate(): void {
    validateGraph(this.tasks);
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    const tasks = [...this.tasks];
    if (tasks.length === 0) {
      return {
        succeeded: true,
        results: new Map(),
        order: [],
      };
    }

    const taskMap = new Map<string, TaskDefinition>();
    const dependents = new Map<string, string[]>();
    const remainingDeps = new Map<string, number>();
    const statusMap = new Map<string, TaskStatus>();
    const results = new Map<string, TaskResult>();
    const order: string[] = [];

    for (const task of tasks) {
      taskMap.set(task.id, task);
      dependents.set(task.id, []);
      statusMap.set(task.id, 'pending');
    }

    for (const task of tasks) {
      const deps = task.deps ?? [];
      remainingDeps.set(task.id, deps.length);
      for (const depId of deps) {
        dependents.get(depId)!.push(task.id);
      }
    }

    const sortedTaskIds = tasks.map((task) => task.id).sort(compareTaskIds);
    const ready = new MinTaskHeap();
    for (const task of tasks) {
      if ((remainingDeps.get(task.id) ?? 0) === 0) {
        ready.push(task.id);
      }
    }

    const runController = new AbortController();
    let hasAborted = false;
    let runningCount = 0;
    let resolveRun!: (summary: RunSummary) => void;
    let isResolved = false;

    const runPromise = new Promise<RunSummary>((resolve) => {
      resolveRun = resolve;
    });

    const emit = (event: RunEvent): void => {
      for (const entry of [...this.listeners]) {
        entry.listener(event);
      }
    };

    const finishIfDone = (): void => {
      if (isResolved) {
        return;
      }

      if (runningCount === 0 && (hasAborted || ready.size === 0)) {
        isResolved = true;
        let succeeded = true;
        for (const task of tasks) {
          if (results.get(task.id)?.status !== 'succeeded') {
            succeeded = false;
            break;
          }
        }

        resolveRun({
          succeeded,
          results,
          order,
        });
      }
    };

    const cancelPendingTasks = (): void => {
      ready.clear();

      for (const id of sortedTaskIds) {
        if (statusMap.get(id) === 'pending') {
          statusMap.set(id, 'cancelled');
          results.set(id, {
            id,
            status: 'cancelled',
            attempts: 0,
          });
          emit({
            type: 'task:complete',
            taskId: id,
            status: 'cancelled',
            attempts: 0,
          });
        }
      }
    };

    const abortRun = (reason?: unknown): void => {
      if (hasAborted) {
        return;
      }

      hasAborted = true;
      runController.abort(reason);
      cancelPendingTasks();
      finishIfDone();
    };

    const skipDependents = (failedTaskId: string): void => {
      const queue = [...(dependents.get(failedTaskId) ?? [])];
      const visited = new Set<string>(queue);

      while (queue.length > 0) {
        const currentId = queue.shift()!;
        if (statusMap.get(currentId) === 'pending') {
          statusMap.set(currentId, 'skipped');
          results.set(currentId, {
            id: currentId,
            status: 'skipped',
            attempts: 0,
          });
          emit({
            type: 'task:complete',
            taskId: currentId,
            status: 'skipped',
            attempts: 0,
          });
        }

        for (const nextId of dependents.get(currentId) ?? []) {
          if (!visited.has(nextId)) {
            visited.add(nextId);
            queue.push(nextId);
          }
        }
      }
    };

    const executeTask = async (task: TaskDefinition): Promise<void> => {
      const depResults = new Map<string, unknown>();
      for (const depId of task.deps ?? []) {
        depResults.set(depId, results.get(depId)?.value);
      }

      const maxRetries = task.retry?.maxRetries ?? 0;
      const delayMs = task.retry?.delayMs ?? 0;
      let attempts = 0;

      try {
        while (true) {
          if (runController.signal.aborted) {
            statusMap.set(task.id, 'cancelled');
            results.set(task.id, {
              id: task.id,
              status: 'cancelled',
              attempts,
            });
            emit({
              type: 'task:complete',
              taskId: task.id,
              status: 'cancelled',
              attempts,
            });
            return;
          }

          attempts += 1;
          emit({
            type: 'task:start',
            taskId: task.id,
            attempt: attempts,
          });

          const ctx: TaskContext = {
            taskId: task.id,
            attempt: attempts,
            signal: runController.signal,
            results: depResults,
          };

          try {
            const value = await task.run(ctx);
            statusMap.set(task.id, 'succeeded');
            results.set(task.id, {
              id: task.id,
              status: 'succeeded',
              attempts,
              value,
            });
            order.push(task.id);
            emit({
              type: 'task:complete',
              taskId: task.id,
              status: 'succeeded',
              attempts,
            });

            if (!runController.signal.aborted) {
              for (const dependentId of dependents.get(task.id) ?? []) {
                if (statusMap.get(dependentId) !== 'pending') {
                  continue;
                }

                const nextRemaining = (remainingDeps.get(dependentId) ?? 0) - 1;
                remainingDeps.set(dependentId, nextRemaining);

                if (nextRemaining === 0) {
                  ready.push(dependentId);
                }
              }
            }

            return;
          } catch (error) {
            if (runController.signal.aborted) {
              statusMap.set(task.id, 'cancelled');
              results.set(task.id, {
                id: task.id,
                status: 'cancelled',
                attempts,
              });
              emit({
                type: 'task:complete',
                taskId: task.id,
                status: 'cancelled',
                attempts,
              });
              return;
            }

            if (attempts <= maxRetries) {
              emit({
                type: 'task:retry',
                taskId: task.id,
                attempt: attempts,
                error,
              });

              const shouldContinue = await waitWithAbort(delayMs, runController.signal);
              if (!shouldContinue) {
                statusMap.set(task.id, 'cancelled');
                results.set(task.id, {
                  id: task.id,
                  status: 'cancelled',
                  attempts,
                });
                emit({
                  type: 'task:complete',
                  taskId: task.id,
                  status: 'cancelled',
                  attempts,
                });
                return;
              }

              continue;
            }

            statusMap.set(task.id, 'failed');
            results.set(task.id, {
              id: task.id,
              status: 'failed',
              attempts,
              error,
            });
            order.push(task.id);
            emit({
              type: 'task:complete',
              taskId: task.id,
              status: 'failed',
              attempts,
            });

            if (this.failureMode === 'fail-fast') {
              abortRun(error);
            } else {
              skipDependents(task.id);
            }

            return;
          }
        }
      } finally {
        runningCount -= 1;
        if (!hasAborted) {
          scheduleReady();
        }
        finishIfDone();
      }
    };

    const scheduleReady = (): void => {
      while (!hasAborted && runningCount < this.concurrency && ready.size > 0) {
        const nextId = ready.pop()!;
        if (statusMap.get(nextId) !== 'pending') {
          continue;
        }

        const task = taskMap.get(nextId)!;
        statusMap.set(nextId, 'running');
        runningCount += 1;
        void executeTask(task);
      }

      finishIfDone();
    };

    const externalSignals: AbortSignal[] = [];
    if (this.signal !== undefined) {
      externalSignals.push(this.signal);
    }
    if (signal !== undefined && signal !== this.signal) {
      externalSignals.push(signal);
    }

    const onExternalAbort = (event: Event): void => {
      const target = event.target as AbortSignal | null;
      abortRun(target?.reason);
    };

    for (const extSignal of externalSignals) {
      if (extSignal.aborted) {
        abortRun(extSignal.reason);
        return runPromise;
      }
    }

    for (const extSignal of externalSignals) {
      extSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      scheduleReady();
      return await runPromise;
    } finally {
      for (const extSignal of externalSignals) {
        extSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }
}
