import type { NormalizedSchedulerOptions, NormalizedTask, ValidatedTaskGraph } from './graph.ts';
import { LexicographicalMinHeap } from './min-heap.ts';
import type {
  ExecutionResult,
  TaskContext,
  TaskLifecycleEvent,
  TaskOutcome,
} from './types.ts';

function createReadOnlyMapView<K, V>(source: Map<K, V>): ReadonlyMap<K, V> {
  const view: ReadonlyMap<K, V> = {
    get size(): number {
      return source.size;
    },
    get(key: K): V | undefined {
      return source.get(key);
    },
    has(key: K): boolean {
      return source.has(key);
    },
    keys(): MapIterator<K> {
      return source.keys();
    },
    values(): MapIterator<V> {
      return source.values();
    },
    entries(): MapIterator<[K, V]> {
      return source.entries();
    },
    forEach(
      callbackfn: (value: V, key: K, map: ReadonlyMap<K, V>) => void,
      thisArg?: unknown
    ): void {
      for (const [key, value] of source) {
        callbackfn.call(thisArg, value, key, view);
      }
    },
    [Symbol.iterator](): MapIterator<[K, V]> {
      return source[Symbol.iterator]();
    },
  };

  return Object.freeze(view);
}

function invokeTask(task: NormalizedTask, context: TaskContext): Promise<unknown> {
  try {
    return Promise.resolve(task.run(context));
  } catch (error) {
    return Promise.reject(error);
  }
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
      resolve(!signal.aborted);
    }, delayMs);

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function executeTaskGraph(
  graph: ValidatedTaskGraph,
  options: NormalizedSchedulerOptions,
  runSignal: AbortSignal | undefined,
  emit: (event: TaskLifecycleEvent) => void
): Promise<ExecutionResult> {
  const totalTasks = graph.tasksById.size;

  if (totalTasks === 0) {
    return Promise.resolve({
      succeeded: true,
      outcomes: createReadOnlyMapView(new Map()),
      completionOrder: Object.freeze([]),
    });
  }

  // Handle pre-aborted cancellation before invoking any task
  if (options.signal?.aborted || runSignal?.aborted) {
    const outcomes = new Map<string, TaskOutcome>();

    for (const taskId of graph.topologicalOrder) {
      outcomes.set(taskId, {
        taskId,
        status: 'cancelled',
        attempts: 0,
      });
      emit({
        type: 'task-complete',
        taskId,
        status: 'cancelled',
        attempts: 0,
      });
    }

    return Promise.resolve({
      succeeded: false,
      outcomes: createReadOnlyMapView(outcomes),
      completionOrder: Object.freeze([]),
    });
  }

  return new Promise<ExecutionResult>((resolve) => {
    const runController = new AbortController();
    const outcomes = new Map<string, TaskOutcome>();
    const outputs = new Map<string, unknown>();
    const completionOrder: string[] = [];
    const activeTaskIds = new Set<string>();
    const remainingDependencies = new Map<string, number>();
    const readyQueue = new LexicographicalMinHeap();

    let runCancelled = false;
    let activeCount = 0;
    let settledCount = 0;
    let succeededCount = 0;
    let resolved = false;

    for (const task of graph.tasksById.values()) {
      remainingDependencies.set(task.id, task.dependencies.length);

      if (task.dependencies.length === 0) {
        readyQueue.push(task.id);
      }
    }

    const cleanupExternalSignals = (): void => {
      options.signal?.removeEventListener('abort', onExternalAbort);
      runSignal?.removeEventListener('abort', onExternalAbort);
    };

    const maybeResolveRun = (): void => {
      if (resolved || activeCount > 0 || settledCount < totalTasks) {
        return;
      }

      resolved = true;
      cleanupExternalSignals();

      resolve({
        succeeded: succeededCount === totalTasks,
        outcomes: createReadOnlyMapView(outcomes),
        completionOrder: Object.freeze([...completionOrder]),
      });
    };

    const settleTask = (outcome: TaskOutcome): void => {
      if (outcomes.has(outcome.taskId)) {
        return;
      }

      outcomes.set(outcome.taskId, outcome);
      settledCount += 1;

      if (outcome.status === 'succeeded') {
        succeededCount += 1;
        outputs.set(outcome.taskId, outcome.output);
        completionOrder.push(outcome.taskId);
      } else if (outcome.status === 'failed') {
        completionOrder.push(outcome.taskId);
      }

      emit({
        type: 'task-complete',
        taskId: outcome.taskId,
        status: outcome.status,
        attempts: outcome.attempts,
      });
    };

    const cancelRun = (): void => {
      if (runCancelled) {
        return;
      }

      runCancelled = true;
      readyQueue.clear();

      for (const taskId of graph.topologicalOrder) {
        if (!outcomes.has(taskId) && !activeTaskIds.has(taskId)) {
          settleTask({
            taskId,
            status: 'cancelled',
            attempts: 0,
          });
        }
      }

      runController.abort();
      maybeResolveRun();
    };

    const onExternalAbort = (): void => {
      cancelRun();
    };

    options.signal?.addEventListener('abort', onExternalAbort, { once: true });
    runSignal?.addEventListener('abort', onExternalAbort, { once: true });

    const skipDependents = (failedTaskId: string): void => {
      const queue = [...(graph.dependentsByTaskId.get(failedTaskId) ?? [])];
      const visited = new Set<string>(queue);

      for (let head = 0; head < queue.length; head += 1) {
        const dependentId = queue[head]!;

        if (outcomes.has(dependentId)) {
          continue;
        }

        settleTask({
          taskId: dependentId,
          status: 'skipped',
          attempts: 0,
        });

        for (const nextDependentId of graph.dependentsByTaskId.get(dependentId) ?? []) {
          if (!visited.has(nextDependentId) && !outcomes.has(nextDependentId)) {
            visited.add(nextDependentId);
            queue.push(nextDependentId);
          }
        }
      }
    };

    const enqueueReadyDependents = (completedTaskId: string): void => {
      for (const dependentId of graph.dependentsByTaskId.get(completedTaskId) ?? []) {
        if (outcomes.has(dependentId)) {
          continue;
        }

        const nextRemaining = remainingDependencies.get(dependentId)! - 1;
        remainingDependencies.set(dependentId, nextRemaining);

        if (nextRemaining === 0) {
          readyQueue.push(dependentId);
        }
      }
    };

    const buildDirectDependencyOutputs = (task: NormalizedTask): ReadonlyMap<string, unknown> => {
      const directOutputs = new Map<string, unknown>();

      for (const dependencyId of task.dependencies) {
        directOutputs.set(dependencyId, outputs.get(dependencyId));
      }

      return createReadOnlyMapView(directOutputs);
    };

    const runTask = async (task: NormalizedTask): Promise<void> => {
      const dependencyOutputs = buildDirectDependencyOutputs(task);

      try {
        for (let attempt = 1; attempt <= task.maxRetries + 1; attempt += 1) {
          if (runCancelled) {
            settleTask({
              taskId: task.id,
              status: 'cancelled',
              attempts: attempt - 1,
            });
            return;
          }

          emit({
            type: 'task-start',
            taskId: task.id,
            attempt,
          });

          const context: TaskContext = Object.freeze({
            taskId: task.id,
            attempt,
            signal: runController.signal,
            dependencyOutputs,
          });

          let taskOutput: unknown;

          try {
            taskOutput = await invokeTask(task, context);
          } catch (error) {
            if (runCancelled) {
              settleTask({
                taskId: task.id,
                status: 'cancelled',
                attempts: attempt,
              });
              return;
            }

            if (attempt <= task.maxRetries) {
              emit({
                type: 'task-retry',
                taskId: task.id,
                attempt,
                error,
              });

              if (runCancelled) {
                settleTask({
                  taskId: task.id,
                  status: 'cancelled',
                  attempts: attempt,
                });
                return;
              }

              const completedDelay = await waitForRetryDelay(
                task.retryDelayMs,
                runController.signal
              );

              if (!completedDelay || runCancelled) {
                settleTask({
                  taskId: task.id,
                  status: 'cancelled',
                  attempts: attempt,
                });
                return;
              }

              continue;
            }

            settleTask({
              taskId: task.id,
              status: 'failed',
              attempts: attempt,
              error,
            });

            if (options.failureMode === 'fail-fast') {
              cancelRun();
            } else {
              skipDependents(task.id);
            }

            return;
          }

          settleTask({
            taskId: task.id,
            status: 'succeeded',
            attempts: attempt,
            output: taskOutput,
          });

          if (!runCancelled) {
            enqueueReadyDependents(task.id);
          }

          return;
        }
      } finally {
        activeTaskIds.delete(task.id);
        activeCount -= 1;

        if (!runCancelled) {
          dispatchReadyTasks();
        }

        maybeResolveRun();
      }
    };

    const dispatchReadyTasks = (): void => {
      while (!runCancelled && activeCount < options.concurrency && readyQueue.size > 0) {
        const nextTaskId = readyQueue.pop()!;

        if (outcomes.has(nextTaskId)) {
          continue;
        }

        const task = graph.tasksById.get(nextTaskId)!;
        activeCount += 1;
        activeTaskIds.add(nextTaskId);
        void runTask(task);
      }
    };

    dispatchReadyTasks();
    maybeResolveRun();
  });
}
