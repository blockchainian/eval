import { compareTaskIds } from './graph.ts';
import type { NormalizedTask, ValidatedGraph } from './graph.ts';
import type {
  ExecutionResult,
  LifecycleEvent,
  RunOptions,
  TaskOutcome,
} from './types.ts';

function setReadonlyProperty<T>(
  target: Record<string, T>,
  key: string,
  value: T,
): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    configurable: false,
    writable: false,
  });
}

function insertSorted(queue: string[], taskId: string): void {
  let low = 0;
  let high = queue.length;

  while (low < high) {
    const mid = (low + high) >>> 1;
    const candidate = queue[mid];
    if (candidate !== undefined && compareTaskIds(candidate, taskId) < 0) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  queue.splice(low, 0, taskId);
}

function waitForRetryDelay(
  delayMs: number,
  signal: AbortSignal,
): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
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

function buildDirectDependencies(
  task: NormalizedTask,
  outcomes: ReadonlyMap<string, TaskOutcome>,
): Readonly<Record<string, unknown>> {
  const directDeps: Record<string, unknown> = {};

  for (const depId of task.dependencies) {
    const outcome = outcomes.get(depId);
    if (outcome !== undefined && outcome.status === 'succeeded') {
      setReadonlyProperty(directDeps, depId, outcome.value);
    }
  }

  return Object.freeze(directDeps);
}

function buildExecutionResult(
  sortedTaskIds: readonly string[],
  outcomes: ReadonlyMap<string, TaskOutcome>,
  completionOrder: readonly string[],
): ExecutionResult {
  const outcomeRecord: Record<string, TaskOutcome> = {};
  let success = true;

  for (const taskId of sortedTaskIds) {
    const outcome = outcomes.get(taskId);
    if (outcome !== undefined) {
      if (outcome.status !== 'succeeded') {
        success = false;
      }

      setReadonlyProperty(outcomeRecord, taskId, outcome);
    }
  }

  return {
    success,
    outcomes: Object.freeze(outcomeRecord),
    completionOrder: Object.freeze([...completionOrder]),
  };
}

function collectExternalSignals(
  graphSignal?: AbortSignal,
  runSignal?: AbortSignal,
): AbortSignal[] {
  const signals: AbortSignal[] = [];

  if (graphSignal !== undefined) {
    signals.push(graphSignal);
  }

  if (runSignal !== undefined && runSignal !== graphSignal) {
    signals.push(runSignal);
  }

  return signals;
}

export async function executeGraph(
  graph: ValidatedGraph,
  emit: (event: LifecycleEvent) => void,
  runOptions?: RunOptions,
): Promise<ExecutionResult> {
  if (graph.tasks.size === 0) {
    return {
      success: true,
      outcomes: Object.freeze({}),
      completionOrder: Object.freeze([]),
    };
  }

  const sortedTaskIds = [...graph.tasks.keys()].sort(compareTaskIds);
  const outcomes = new Map<string, TaskOutcome>();
  const completionOrder: string[] = [];
  const runController = new AbortController();
  const externalSignals = collectExternalSignals(
    graph.options.signal,
    runOptions?.signal,
  );

  const settleTask = (taskId: string, outcome: TaskOutcome): boolean => {
    if (outcomes.has(taskId)) {
      return false;
    }

    const frozenOutcome = Object.freeze(outcome);
    outcomes.set(taskId, frozenOutcome);

    if (
      frozenOutcome.status === 'succeeded' ||
      frozenOutcome.status === 'failed'
    ) {
      completionOrder.push(taskId);
    }

    emit({
      type: 'task:complete',
      taskId,
      status: frozenOutcome.status,
      attempts: frozenOutcome.attempts,
    });

    return true;
  };

  const preAbortedSignal = externalSignals.find((signal) => signal.aborted);
  if (preAbortedSignal !== undefined) {
    runController.abort(preAbortedSignal.reason);

    for (const taskId of sortedTaskIds) {
      settleTask(taskId, {
        taskId,
        status: 'cancelled',
        attempts: 0,
      });
    }

    return buildExecutionResult(sortedTaskIds, outcomes, completionOrder);
  }

  const remainingDeps = new Map<string, number>();
  const readyQueue: string[] = [];
  const activeTasks = new Set<string>();

  for (const taskId of sortedTaskIds) {
    const task = graph.tasks.get(taskId);
    if (task === undefined) {
      continue;
    }

    remainingDeps.set(taskId, task.dependencies.length);
    if (task.dependencies.length === 0) {
      readyQueue.push(taskId);
    }
  }

  const abortCleanups: Array<() => void> = [];

  try {
    await new Promise<void>((resolve) => {
      let finished = false;

      const finishIfDone = (): void => {
        if (
          !finished &&
          activeTasks.size === 0 &&
          outcomes.size === graph.tasks.size
        ) {
          finished = true;
          resolve();
        }
      };

      const cancelRun = (reason?: unknown): void => {
        if (!runController.signal.aborted) {
          runController.abort(reason);
        }

        readyQueue.length = 0;

        for (const taskId of sortedTaskIds) {
          if (!activeTasks.has(taskId) && !outcomes.has(taskId)) {
            settleTask(taskId, {
              taskId,
              status: 'cancelled',
              attempts: 0,
            });
          }
        }

        finishIfDone();
      };

      const skipDependents = (failedTaskId: string): void => {
        const toSkip: string[] = [];
        const visited = new Set<string>();
        const stack: string[] = [...(graph.dependents.get(failedTaskId) ?? [])];

        while (stack.length > 0) {
          const depId = stack.pop();
          if (depId === undefined || visited.has(depId)) {
            continue;
          }

          visited.add(depId);
          if (!outcomes.has(depId)) {
            toSkip.push(depId);
          }

          const nextDependents = graph.dependents.get(depId);
          if (nextDependents !== undefined) {
            for (const nextId of nextDependents) {
              if (!visited.has(nextId)) {
                stack.push(nextId);
              }
            }
          }
        }

        toSkip.sort(compareTaskIds);
        for (const depId of toSkip) {
          if (!outcomes.has(depId)) {
            settleTask(depId, {
              taskId: depId,
              status: 'skipped',
              attempts: 0,
            });
          }
        }
      };

      const unlockDependents = (succeededTaskId: string): void => {
        const dependents = graph.dependents.get(succeededTaskId);
        if (dependents === undefined) {
          return;
        }

        for (const depId of dependents) {
          if (outcomes.has(depId)) {
            continue;
          }

          const remaining = remainingDeps.get(depId);
          if (remaining === undefined) {
            continue;
          }

          const nextRemaining = remaining - 1;
          remainingDeps.set(depId, nextRemaining);

          if (nextRemaining === 0) {
            insertSorted(readyQueue, depId);
          }
        }
      };

      const runTask = async (task: NormalizedTask): Promise<void> => {
        const directDeps = buildDirectDependencies(task, outcomes);
        const maxAttempts = 1 + task.retry.maxRetries;

        try {
          for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
            if (attempt > 1 && runController.signal.aborted) {
              settleTask(task.id, {
                taskId: task.id,
                status: 'cancelled',
                attempts: attempt - 1,
              });
              return;
            }

            emit({
              type: 'task:start',
              taskId: task.id,
              attempt,
            });

            try {
              const value = await task.run({
                taskId: task.id,
                attempt,
                signal: runController.signal,
                dependencies: directDeps,
              });

              settleTask(task.id, {
                taskId: task.id,
                status: 'succeeded',
                attempts: attempt,
                value,
              });

              if (!runController.signal.aborted) {
                unlockDependents(task.id);
              }

              return;
            } catch (error: unknown) {
              if (runController.signal.aborted) {
                settleTask(task.id, {
                  taskId: task.id,
                  status: 'cancelled',
                  attempts: attempt,
                });
                return;
              }

              if (attempt <= task.retry.maxRetries) {
                emit({
                  type: 'task:retry',
                  taskId: task.id,
                  attempt,
                  error,
                });

                if (runController.signal.aborted) {
                  settleTask(task.id, {
                    taskId: task.id,
                    status: 'cancelled',
                    attempts: attempt,
                  });
                  return;
                }

                if (task.retry.delayMs > 0) {
                  const completedDelay = await waitForRetryDelay(
                    task.retry.delayMs,
                    runController.signal,
                  );

                  if (!completedDelay || runController.signal.aborted) {
                    settleTask(task.id, {
                      taskId: task.id,
                      status: 'cancelled',
                      attempts: attempt,
                    });
                    return;
                  }
                }

                continue;
              }

              settleTask(task.id, {
                taskId: task.id,
                status: 'failed',
                attempts: attempt,
                error,
              });

              if (graph.options.failureMode === 'fail-fast') {
                cancelRun(error);
              } else {
                skipDependents(task.id);
              }

              return;
            }
          }
        } finally {
          activeTasks.delete(task.id);
          dispatch();
          finishIfDone();
        }
      };

      const dispatch = (): void => {
        while (
          !runController.signal.aborted &&
          activeTasks.size < graph.options.concurrency &&
          readyQueue.length > 0
        ) {
          const nextTaskId = readyQueue.shift();
          if (nextTaskId === undefined) {
            break;
          }

          if (outcomes.has(nextTaskId)) {
            continue;
          }

          const task = graph.tasks.get(nextTaskId);
          if (task === undefined) {
            continue;
          }

          activeTasks.add(nextTaskId);
          void runTask(task);
        }
      };

      for (const signal of externalSignals) {
        const onAbort = (): void => {
          cancelRun(signal.reason);
        };

        signal.addEventListener('abort', onAbort, { once: true });
        abortCleanups.push(() => {
          signal.removeEventListener('abort', onAbort);
        });
      }

      dispatch();
      finishIfDone();
    });
  } finally {
    for (const cleanup of abortCleanups) {
      cleanup();
    }
  }

  return buildExecutionResult(sortedTaskIds, outcomes, completionOrder);
}
