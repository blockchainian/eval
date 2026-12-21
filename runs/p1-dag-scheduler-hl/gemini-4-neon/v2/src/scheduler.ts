import {
  buildValidatedGraph,
  compareTaskIds,
  TaskIdMinHeap,
  validateSchedulerOptions,
  type NormalizedTask,
} from './graph.ts';
import type {
  ExecutionSummary,
  RunOptions,
  SchedulerEvent,
  SchedulerEventListener,
  SchedulerOptions,
  TaskDefinition,
  TaskOutcome,
  TaskStatus,
  Unsubscribe,
} from './types.ts';

function waitForRetryDelay(
  delayMs: number,
  signal: AbortSignal
): Promise<boolean> {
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

function cloneTaskDefinition(task: TaskDefinition): TaskDefinition {
  const retry =
    task.retry !== undefined &&
    typeof task.retry === 'object' &&
    task.retry !== null
      ? { ...task.retry }
      : task.retry;

  return {
    id: task.id,
    dependencies:
      task.dependencies !== undefined ? [...task.dependencies] : undefined,
    retry,
    run: task.run,
  };
}

export class DagScheduler {
  readonly #tasks: readonly TaskDefinition[];
  readonly #options: SchedulerOptions;
  readonly #listeners = new Set<SchedulerEventListener>();

  constructor(
    tasks: readonly TaskDefinition[],
    options: SchedulerOptions = {}
  ) {
    this.#tasks = tasks.map(cloneTaskDefinition);
    this.#options = { ...options };
  }

  validate(): void {
    validateSchedulerOptions(this.#options);
    buildValidatedGraph(this.#tasks);
  }

  getTopologicalOrder(): string[] {
    validateSchedulerOptions(this.#options);
    const graph = buildValidatedGraph(this.#tasks);
    return [...graph.topologicalOrder];
  }

  subscribe(listener: SchedulerEventListener): Unsubscribe {
    this.#listeners.add(listener);

    return () => {
      this.#listeners.delete(listener);
    };
  }

  async run(runOptions: RunOptions = {}): Promise<ExecutionSummary> {
    const validatedOptions = validateSchedulerOptions(this.#options);
    const graph = buildValidatedGraph(this.#tasks);

    if (graph.tasks.size === 0) {
      return {
        success: true,
        outcomes: new Map(),
        completionOrder: [],
      };
    }

    const runController = new AbortController();
    const statuses = new Map<string, 'pending' | 'running' | TaskStatus>();
    const remainingDeps = new Map<string, number>();
    const outcomes = new Map<string, TaskOutcome>();
    const completionOrder: string[] = [];
    const readyHeap = new TaskIdMinHeap();
    const totalTasks = graph.tasks.size;
    let activeCount = 0;
    let settledCount = 0;

    for (const task of graph.tasks.values()) {
      statuses.set(task.id, 'pending');
      remainingDeps.set(task.id, task.dependencies.length);

      if (task.dependencies.length === 0) {
        readyHeap.push(task.id);
      }
    }

    const emit = (event: SchedulerEvent): void => {
      for (const listener of [...this.#listeners]) {
        listener(event);
      }
    };

    const settleTask = (outcome: TaskOutcome): void => {
      if (outcomes.has(outcome.taskId)) {
        return;
      }

      statuses.set(outcome.taskId, outcome.status);
      outcomes.set(outcome.taskId, outcome);
      settledCount += 1;

      if (outcome.status === 'succeeded' || outcome.status === 'failed') {
        completionOrder.push(outcome.taskId);
      }

      emit({
        type: 'task:complete',
        taskId: outcome.taskId,
        status: outcome.status,
        attempts: outcome.attempts,
      });
    };

    const cancelPendingTasks = (): void => {
      for (const taskId of graph.topologicalOrder) {
        if (statuses.get(taskId) === 'pending') {
          settleTask({
            taskId,
            status: 'cancelled',
            attempts: 0,
          });
        }
      }
    };

    const skipDependents = (failedTaskId: string): void => {
      const toSkip: string[] = [];
      const visited = new Set<string>();
      const queue: string[] = [...(graph.dependents.get(failedTaskId) ?? [])];

      while (queue.length > 0) {
        const currentId = queue.shift();

        if (currentId === undefined || visited.has(currentId)) {
          continue;
        }

        visited.add(currentId);

        if (statuses.get(currentId) === 'pending') {
          toSkip.push(currentId);
        }

        const nextDependents = graph.dependents.get(currentId) ?? [];

        for (const depId of nextDependents) {
          if (!visited.has(depId)) {
            queue.push(depId);
          }
        }
      }

      toSkip.sort(compareTaskIds);

      for (const taskId of toSkip) {
        settleTask({
          taskId,
          status: 'skipped',
          attempts: 0,
        });
      }
    };

    const buildDependencyOutputs = (
      task: NormalizedTask
    ): Readonly<Record<string, unknown>> => {
      const outputs: Record<string, unknown> = Object.create(null);

      for (const depId of task.dependencies) {
        outputs[depId] = outcomes.get(depId)?.output;
      }

      return Object.freeze(outputs);
    };

    const externalSignals: AbortSignal[] = [];

    if (validatedOptions.signal !== undefined) {
      externalSignals.push(validatedOptions.signal);
    }

    if (
      runOptions.signal !== undefined &&
      runOptions.signal !== validatedOptions.signal
    ) {
      externalSignals.push(runOptions.signal);
    }

    const preAbortedSignal = externalSignals.find((sig) => sig.aborted);

    if (preAbortedSignal !== undefined) {
      runController.abort(preAbortedSignal.reason);
      cancelPendingTasks();

      return {
        success: false,
        outcomes,
        completionOrder,
      };
    }

    return new Promise<ExecutionSummary>((resolve) => {
      let resolved = false;

      const externalAbortHandlers: Array<{
        signal: AbortSignal;
        handler: () => void;
      }> = [];

      const cleanupListeners = (): void => {
        for (const { signal, handler } of externalAbortHandlers) {
          signal.removeEventListener('abort', handler);
        }

        runController.signal.removeEventListener('abort', handleRunAbort);
      };

      const finishIfDone = (): void => {
        if (resolved || settledCount !== totalTasks || activeCount !== 0) {
          return;
        }

        resolved = true;
        cleanupListeners();

        let allSucceeded = true;

        for (const outcome of outcomes.values()) {
          if (outcome.status !== 'succeeded') {
            allSucceeded = false;
            break;
          }
        }

        resolve({
          success: allSucceeded,
          outcomes,
          completionOrder,
        });
      };

      const handleRunAbort = (): void => {
        cancelPendingTasks();
        finishIfDone();
      };

      runController.signal.addEventListener('abort', handleRunAbort, {
        once: true,
      });

      for (const signal of externalSignals) {
        const handler = (): void => {
          if (!runController.signal.aborted) {
            runController.abort(signal.reason);
          }
        };

        externalAbortHandlers.push({ signal, handler });
        signal.addEventListener('abort', handler, { once: true });
      }

      const executeTask = async (task: NormalizedTask): Promise<void> => {
        const dependencyOutputs = buildDependencyOutputs(task);
        const maxAttempts = task.retry.maxRetries + 1;
        let attempts = 0;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          attempts = attempt;
          emit({
            type: 'task:start',
            taskId: task.id,
            attempt,
          });

          try {
            const output = await task.run({
              taskId: task.id,
              attempt,
              signal: runController.signal,
              dependencyOutputs,
            });

            activeCount -= 1;
            settleTask({
              taskId: task.id,
              status: 'succeeded',
              attempts,
              output,
            });

            if (!runController.signal.aborted) {
              const dependents = graph.dependents.get(task.id) ?? [];

              for (const depTaskId of dependents) {
                if (statuses.get(depTaskId) !== 'pending') {
                  continue;
                }

                const nextCount = (remainingDeps.get(depTaskId) ?? 0) - 1;
                remainingDeps.set(depTaskId, nextCount);

                if (nextCount === 0) {
                  readyHeap.push(depTaskId);
                }
              }

              dispatch();
            }

            finishIfDone();
            return;
          } catch (error) {
            if (runController.signal.aborted) {
              activeCount -= 1;
              settleTask({
                taskId: task.id,
                status: 'cancelled',
                attempts,
              });
              finishIfDone();
              return;
            }

            if (attempt < maxAttempts) {
              emit({
                type: 'task:retry',
                taskId: task.id,
                attempt,
                error,
              });

              const completedDelay = await waitForRetryDelay(
                task.retry.delayMs,
                runController.signal
              );

              if (!completedDelay || runController.signal.aborted) {
                activeCount -= 1;
                settleTask({
                  taskId: task.id,
                  status: 'cancelled',
                  attempts,
                });
                finishIfDone();
                return;
              }

              continue;
            }

            activeCount -= 1;
            settleTask({
              taskId: task.id,
              status: 'failed',
              attempts,
              error,
            });

            if (validatedOptions.failureMode === 'fail-fast') {
              if (!runController.signal.aborted) {
                runController.abort(error);
              }
            } else {
              skipDependents(task.id);
              dispatch();
            }

            finishIfDone();
            return;
          }
        }
      };

      const dispatch = (): void => {
        while (
          !runController.signal.aborted &&
          activeCount < validatedOptions.concurrency &&
          readyHeap.size > 0
        ) {
          const taskId = readyHeap.pop();

          if (taskId === undefined || statuses.get(taskId) !== 'pending') {
            continue;
          }

          const task = graph.tasks.get(taskId);

          if (task === undefined) {
            continue;
          }

          statuses.set(taskId, 'running');
          activeCount += 1;
          void executeTask(task);
        }
      };

      dispatch();
    });
  }
}
