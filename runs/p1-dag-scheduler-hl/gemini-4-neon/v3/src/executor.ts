import type { LifecycleBus } from './events.ts';
import {
  compareTaskIds,
  type NormalizedSchedulerOptions,
  type NormalizedTask,
  type ValidatedGraph,
} from './graph.ts';
import type {
  ExecutionSummary,
  RunOptions,
  TaskContext,
  TaskOutcome,
} from './types.ts';

function collectExternalSignals(
  options: NormalizedSchedulerOptions,
  runOptions?: RunOptions
): AbortSignal[] {
  const signals: AbortSignal[] = [];

  if (options.signal !== undefined) {
    signals.push(options.signal);
  }

  if (runOptions?.signal !== undefined && runOptions.signal !== options.signal) {
    signals.push(runOptions.signal);
  }

  return signals;
}

function insertSorted(queue: string[], taskId: string): void {
  let low = 0;
  let high = queue.length;

  while (low < high) {
    const mid = (low + high) >>> 1;
    const midValue = queue[mid];

    if (midValue !== undefined && compareTaskIds(midValue, taskId) < 0) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  queue.splice(low, 0, taskId);
}

function buildDependencyOutputs(
  dependencies: readonly string[],
  outcomes: ReadonlyMap<string, TaskOutcome>
): Readonly<Record<string, unknown>> {
  const outputs: Record<string, unknown> = {};

  for (const dependencyId of dependencies) {
    const outcome = outcomes.get(dependencyId);

    Object.defineProperty(outputs, dependencyId, {
      value: outcome?.value,
      enumerable: true,
      writable: false,
      configurable: false,
    });
  }

  return Object.freeze(outputs);
}

function buildResults(
  topologicalOrder: readonly string[],
  outcomes: ReadonlyMap<string, TaskOutcome>
): Readonly<Record<string, TaskOutcome>> {
  const results: Record<string, TaskOutcome> = {};

  for (const taskId of topologicalOrder) {
    const outcome = outcomes.get(taskId);

    if (outcome !== undefined) {
      Object.defineProperty(results, taskId, {
        value: outcome,
        enumerable: true,
        writable: false,
        configurable: false,
      });
    }
  }

  return Object.freeze(results);
}

function findReachableDependents(
  startTaskId: string,
  dependents: ReadonlyMap<string, readonly string[]>
): Set<string> {
  const visited = new Set<string>();
  const stack: string[] = [];
  const direct = dependents.get(startTaskId);

  if (direct !== undefined) {
    for (const dependentId of direct) {
      stack.push(dependentId);
    }
  }

  while (stack.length > 0) {
    const currentId = stack.pop();

    if (currentId === undefined || visited.has(currentId)) {
      continue;
    }

    visited.add(currentId);

    const nextDependents = dependents.get(currentId);

    if (nextDependents !== undefined) {
      for (const nextId of nextDependents) {
        if (!visited.has(nextId)) {
          stack.push(nextId);
        }
      }
    }
  }

  return visited;
}

function waitForDelay(delayMs: number, signal: AbortSignal): Promise<boolean> {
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

export function executeGraph(
  graph: ValidatedGraph,
  options: NormalizedSchedulerOptions,
  bus: LifecycleBus,
  runOptions?: RunOptions
): Promise<ExecutionSummary> {
  if (graph.tasks.size === 0) {
    return Promise.resolve({
      success: true,
      results: Object.freeze({}),
      completionOrder: Object.freeze([]),
    });
  }

  const externalSignals = collectExternalSignals(options, runOptions);
  const outcomes = new Map<string, TaskOutcome>();

  const preAbortedSignal = externalSignals.find((signal) => signal.aborted);

  if (preAbortedSignal !== undefined) {
    for (const taskId of graph.topologicalOrder) {
      const outcome: TaskOutcome = Object.freeze({
        id: taskId,
        status: 'cancelled',
        attempts: 0,
      });

      outcomes.set(taskId, outcome);
      bus.emit({
        type: 'complete',
        taskId,
        status: 'cancelled',
        attempts: 0,
      });
    }

    return Promise.resolve({
      success: false,
      results: buildResults(graph.topologicalOrder, outcomes),
      completionOrder: Object.freeze([]),
    });
  }

  return new Promise<ExecutionSummary>((resolve) => {
    const runController = new AbortController();
    const completionOrder: string[] = [];
    const startedTasks = new Set<string>();
    const remainingDependencies = new Map<string, number>();
    const readyQueue: string[] = [];
    const externalListeners: Array<{
      signal: AbortSignal;
      handler: () => void;
    }> = [];

    let activeCount = 0;
    let succeededCount = 0;
    let dispatching = false;
    let finished = false;

    const cleanupExternalListeners = () => {
      for (const entry of externalListeners) {
        entry.signal.removeEventListener('abort', entry.handler);
      }

      externalListeners.length = 0;
    };

    const finishIfDone = () => {
      if (finished || outcomes.size < graph.tasks.size || activeCount > 0) {
        return;
      }

      finished = true;
      cleanupExternalListeners();

      resolve({
        success: succeededCount === graph.tasks.size,
        results: buildResults(graph.topologicalOrder, outcomes),
        completionOrder: Object.freeze([...completionOrder]),
      });
    };

    const settleTask = (outcome: TaskOutcome) => {
      if (outcomes.has(outcome.id)) {
        return;
      }

      const frozenOutcome = Object.freeze(outcome);

      outcomes.set(outcome.id, frozenOutcome);

      if (outcome.status === 'succeeded') {
        succeededCount += 1;
        completionOrder.push(outcome.id);
      } else if (outcome.status === 'failed') {
        completionOrder.push(outcome.id);
      }

      bus.emit({
        type: 'complete',
        taskId: outcome.id,
        status: outcome.status,
        attempts: outcome.attempts,
      });
    };

    const cancelUnstartedTasks = () => {
      readyQueue.length = 0;

      for (const taskId of graph.topologicalOrder) {
        if (!startedTasks.has(taskId) && !outcomes.has(taskId)) {
          settleTask({
            id: taskId,
            status: 'cancelled',
            attempts: 0,
          });
        }
      }
    };

    const triggerCancellation = (reason: unknown) => {
      if (!runController.signal.aborted) {
        runController.abort(reason);
      }

      cancelUnstartedTasks();
      finishIfDone();
    };

    const skipDependents = (failedTaskId: string) => {
      const reachable = findReachableDependents(failedTaskId, graph.dependents);

      for (const taskId of graph.topologicalOrder) {
        if (reachable.has(taskId) && !outcomes.has(taskId)) {
          settleTask({
            id: taskId,
            status: 'skipped',
            attempts: 0,
          });
        }
      }
    };

    const unlockDependents = (succeededTaskId: string) => {
      if (runController.signal.aborted) {
        return;
      }

      const dependents = graph.dependents.get(succeededTaskId);

      if (dependents === undefined) {
        return;
      }

      for (const dependentId of dependents) {
        if (outcomes.has(dependentId)) {
          continue;
        }

        const remaining = (remainingDependencies.get(dependentId) ?? 0) - 1;

        remainingDependencies.set(dependentId, remaining);

        if (remaining === 0) {
          insertSorted(readyQueue, dependentId);
        }
      }
    };

    const runTask = async (task: NormalizedTask): Promise<void> => {
      const dependencyOutputs = buildDependencyOutputs(
        task.dependencies,
        outcomes
      );
      const maxAttempts = task.retry.maxRetries + 1;

      let terminalOutcome: TaskOutcome | undefined;

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        const context: TaskContext = Object.freeze({
          taskId: task.id,
          attempt,
          signal: runController.signal,
          dependencies: dependencyOutputs,
        });

        bus.emit({
          type: 'start',
          taskId: task.id,
          attempt,
        });

        try {
          const value = await task.run(context);

          terminalOutcome = {
            id: task.id,
            status: 'succeeded',
            attempts: attempt,
            value,
          };
          break;
        } catch (error) {
          if (runController.signal.aborted) {
            terminalOutcome = {
              id: task.id,
              status: 'cancelled',
              attempts: attempt,
            };
            break;
          }

          if (attempt <= task.retry.maxRetries) {
            bus.emit({
              type: 'retry',
              taskId: task.id,
              attempt,
              error,
            });

            if (runController.signal.aborted) {
              terminalOutcome = {
                id: task.id,
                status: 'cancelled',
                attempts: attempt,
              };
              break;
            }

            const delayCompleted = await waitForDelay(
              task.retry.delayMs,
              runController.signal
            );

            if (!delayCompleted || runController.signal.aborted) {
              terminalOutcome = {
                id: task.id,
                status: 'cancelled',
                attempts: attempt,
              };
              break;
            }
          } else {
            terminalOutcome = {
              id: task.id,
              status: 'failed',
              attempts: attempt,
              error,
            };
            break;
          }
        }
      }

      activeCount -= 1;

      if (terminalOutcome !== undefined) {
        settleTask(terminalOutcome);

        if (terminalOutcome.status === 'succeeded') {
          unlockDependents(task.id);
          dispatchReadyTasks();
        } else if (terminalOutcome.status === 'failed') {
          if (options.failureMode === 'fail-fast') {
            triggerCancellation(terminalOutcome.error);
          } else {
            skipDependents(task.id);
            dispatchReadyTasks();
          }
        }
      }

      finishIfDone();
    };

    const dispatchReadyTasks = () => {
      if (dispatching) {
        return;
      }

      dispatching = true;

      try {
        while (
          !runController.signal.aborted &&
          activeCount < options.concurrency &&
          readyQueue.length > 0
        ) {
          const taskId = readyQueue.shift();

          if (taskId === undefined || outcomes.has(taskId)) {
            continue;
          }

          const task = graph.tasks.get(taskId);

          if (task === undefined) {
            continue;
          }

          startedTasks.add(taskId);
          activeCount += 1;
          void runTask(task);
        }
      } finally {
        dispatching = false;
      }
    };

    for (const signal of externalSignals) {
      const handler = () => {
        triggerCancellation(signal.reason);
      };

      externalListeners.push({ signal, handler });
      signal.addEventListener('abort', handler, { once: true });
    }

    for (const taskId of graph.topologicalOrder) {
      const task = graph.tasks.get(taskId);

      if (task === undefined) {
        continue;
      }

      remainingDependencies.set(taskId, task.dependencies.length);

      if (task.dependencies.length === 0) {
        insertSorted(readyQueue, taskId);
      }
    }

    dispatchReadyTasks();
    finishIfDone();
  });
}
