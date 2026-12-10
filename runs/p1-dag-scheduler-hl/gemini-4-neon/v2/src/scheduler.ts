import {
  compileGraph,
  insertSorted,
  validateOptions,
} from './graph.ts';
import type { CompiledGraph, CompiledTask } from './graph.ts';
import type {
  ExecutionSummary,
  LifecycleEvent,
  LifecycleListener,
  NormalizedSchedulerOptions,
  RunOptions,
  SchedulerOptions,
  TaskDefinition,
  TaskResult,
  Unsubscribe,
} from './types.ts';

function cloneTasks(tasks: readonly TaskDefinition[]): TaskDefinition[] {
  return tasks.map((task) => ({
    id: task.id,
    dependencies: task.dependencies !== undefined ? [...task.dependencies] : undefined,
    retry:
      task.retry !== undefined && task.retry !== null && typeof task.retry === 'object'
        ? { ...task.retry }
        : task.retry,
    run: task.run,
  }));
}

function waitForDelay(delayMs: number, signal: AbortSignal): Promise<boolean> {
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
  dependencyIds: readonly string[],
  outputs: ReadonlyMap<string, unknown>,
): Readonly<Record<string, unknown>> {
  const directDeps: Record<string, unknown> = {};

  for (const depId of dependencyIds) {
    Object.defineProperty(directDeps, depId, {
      value: outputs.get(depId),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }

  return Object.freeze(directDeps);
}

export class DagScheduler {
  private readonly rawTasks: readonly TaskDefinition[];
  private readonly rawOptions: SchedulerOptions;
  private readonly listeners: Set<LifecycleListener>;
  private compiledGraph: CompiledGraph | null;
  private normalizedOptions: NormalizedSchedulerOptions | null;

  constructor(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}) {
    this.rawTasks = cloneTasks(tasks);
    this.rawOptions = { ...options };
    this.listeners = new Set();
    this.compiledGraph = null;
    this.normalizedOptions = null;
  }

  validate(): void {
    this.prepareExecution();
  }

  computeTopologicalOrder(): string[] {
    const { graph } = this.prepareExecution();

    return [...graph.topologicalOrder];
  }

  subscribe(listener: LifecycleListener): Unsubscribe {
    this.listeners.add(listener);

    let active = true;

    return () => {
      if (!active) {
        return;
      }

      active = false;
      this.listeners.delete(listener);
    };
  }

  async run(runOptions: RunOptions = {}): Promise<ExecutionSummary> {
    const { graph, options } = this.prepareExecution();

    if (graph.tasksById.size === 0) {
      return {
        success: true,
        results: new Map(),
        completionOrder: [],
      };
    }

    const runController = new AbortController();
    const results = new Map<string, TaskResult>();
    const outputs = new Map<string, unknown>();
    const completionOrder: string[] = [];
    const remainingDependencies = new Map<string, number>();
    const readyQueue: string[] = [];
    const activeTasks = new Set<string>();
    const totalTasks = graph.tasksById.size;

    let settledCount = 0;
    let resolved = false;
    let resolveRun!: (summary: ExecutionSummary) => void;

    const runPromise = new Promise<ExecutionSummary>((resolve) => {
      resolveRun = resolve;
    });

    const emitEvent = (event: LifecycleEvent): void => {
      for (const listener of Array.from(this.listeners)) {
        listener(event);
      }
    };

    const finishIfDone = (): void => {
      if (resolved || settledCount !== totalTasks || activeTasks.size !== 0) {
        return;
      }

      resolved = true;

      let allSucceeded = true;

      for (const result of results.values()) {
        if (result.status !== 'succeeded') {
          allSucceeded = false;
          break;
        }
      }

      resolveRun({
        success: allSucceeded,
        results,
        completionOrder,
      });
    };

    const settleTask = (result: TaskResult): void => {
      if (results.has(result.taskId)) {
        return;
      }

      results.set(result.taskId, Object.freeze(result));
      settledCount += 1;

      if (result.status === 'succeeded') {
        outputs.set(result.taskId, result.output);
        completionOrder.push(result.taskId);
      } else if (result.status === 'failed') {
        completionOrder.push(result.taskId);
      }

      emitEvent({
        type: 'task:complete',
        taskId: result.taskId,
        status: result.status,
        attempts: result.attempts,
      });
    };

    const cancelUnstartedTasks = (): void => {
      readyQueue.length = 0;

      for (const taskId of graph.topologicalOrder) {
        if (!results.has(taskId) && !activeTasks.has(taskId)) {
          settleTask({
            taskId,
            status: 'cancelled',
            attempts: 0,
          });
        }
      }
    };

    const triggerCancellation = (): void => {
      if (!runController.signal.aborted) {
        runController.abort();
      }

      cancelUnstartedTasks();
      finishIfDone();
    };

    const skipDependents = (failedTaskId: string): void => {
      const toSkip = new Set<string>();
      const queue: string[] = [...(graph.dependentsById.get(failedTaskId) ?? [])];

      while (queue.length > 0) {
        const dependentId = queue.shift()!;

        if (toSkip.has(dependentId) || results.has(dependentId)) {
          continue;
        }

        toSkip.add(dependentId);

        const nextDependents = graph.dependentsById.get(dependentId) ?? [];

        for (const nextId of nextDependents) {
          if (!toSkip.has(nextId) && !results.has(nextId)) {
            queue.push(nextId);
          }
        }
      }

      for (const taskId of graph.topologicalOrder) {
        if (toSkip.has(taskId)) {
          settleTask({
            taskId,
            status: 'skipped',
            attempts: 0,
          });
        }
      }
    };

    const executeTask = async (task: CompiledTask): Promise<void> => {
      const directDeps = buildDirectDependencies(task.dependencies, outputs);
      const maxAttempts = task.retry.maxRetries + 1;

      let attempts = 0;
      let terminalResult: TaskResult = {
        taskId: task.id,
        status: 'cancelled',
        attempts: 0,
      };

      try {
        while (attempts < maxAttempts) {
          attempts += 1;

          emitEvent({
            type: 'task:start',
            taskId: task.id,
            attempt: attempts,
          });

          try {
            const output = await task.run({
              taskId: task.id,
              attempt: attempts,
              signal: runController.signal,
              dependencies: directDeps,
            });

            terminalResult = {
              taskId: task.id,
              status: 'succeeded',
              attempts,
              output,
            };

            break;
          } catch (error) {
            if (runController.signal.aborted) {
              terminalResult = {
                taskId: task.id,
                status: 'cancelled',
                attempts,
              };

              break;
            }

            if (attempts < maxAttempts) {
              emitEvent({
                type: 'task:retry',
                taskId: task.id,
                attempt: attempts,
                error,
              });

              if (runController.signal.aborted) {
                terminalResult = {
                  taskId: task.id,
                  status: 'cancelled',
                  attempts,
                };

                break;
              }

              if (task.retry.delayMs > 0) {
                const completedDelay = await waitForDelay(
                  task.retry.delayMs,
                  runController.signal,
                );

                if (!completedDelay || runController.signal.aborted) {
                  terminalResult = {
                    taskId: task.id,
                    status: 'cancelled',
                    attempts,
                  };

                  break;
                }
              }

              continue;
            }

            terminalResult = {
              taskId: task.id,
              status: 'failed',
              attempts,
              error,
            };

            break;
          }
        }
      } finally {
        activeTasks.delete(task.id);
        settleTask(terminalResult);

        if (terminalResult.status === 'succeeded' && !runController.signal.aborted) {
          const dependents = graph.dependentsById.get(task.id) ?? [];

          for (const dependentId of dependents) {
            if (results.has(dependentId)) {
              continue;
            }

            const remaining = (remainingDependencies.get(dependentId) ?? 0) - 1;
            remainingDependencies.set(dependentId, remaining);

            if (remaining === 0) {
              insertSorted(readyQueue, dependentId);
            }
          }
        } else if (terminalResult.status === 'failed') {
          if (options.failureMode === 'fail-fast') {
            triggerCancellation();
          } else {
            skipDependents(task.id);
          }
        }

        dispatchReadyTasks();
        finishIfDone();
      }
    };

    const dispatchReadyTasks = (): void => {
      while (
        !runController.signal.aborted &&
        activeTasks.size < options.concurrency &&
        readyQueue.length > 0
      ) {
        const taskId = readyQueue.shift()!;

        if (results.has(taskId)) {
          continue;
        }

        const task = graph.tasksById.get(taskId);

        if (task === undefined) {
          continue;
        }

        activeTasks.add(taskId);
        void executeTask(task);
      }
    };

    const externalSignals: AbortSignal[] = [];

    if (options.signal !== undefined) {
      externalSignals.push(options.signal);
    }

    if (runOptions.signal !== undefined && runOptions.signal !== options.signal) {
      externalSignals.push(runOptions.signal);
    }

    const isPreAborted = externalSignals.some((signal) => signal.aborted);

    if (isPreAborted) {
      triggerCancellation();

      return runPromise;
    }

    const onExternalAbort = (): void => {
      triggerCancellation();
    };

    for (const signal of externalSignals) {
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    for (const task of graph.tasksById.values()) {
      remainingDependencies.set(task.id, task.dependencies.length);

      if (task.dependencies.length === 0) {
        insertSorted(readyQueue, task.id);
      }
    }

    try {
      dispatchReadyTasks();
      finishIfDone();

      return await runPromise;
    } finally {
      for (const signal of externalSignals) {
        signal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  private prepareExecution(): {
    graph: CompiledGraph;
    options: NormalizedSchedulerOptions;
  } {
    if (this.compiledGraph === null || this.normalizedOptions === null) {
      const normalizedOptions = validateOptions(this.rawOptions);
      const compiledGraph = compileGraph(this.rawTasks);

      this.normalizedOptions = normalizedOptions;
      this.compiledGraph = compiledGraph;
    }

    return {
      graph: this.compiledGraph,
      options: this.normalizedOptions,
    };
  }
}
