import { MinHeap, compareLexicographically } from './min-heap.ts';
import type {
  ExecutionSummary,
  LifecycleEvent,
  NormalizedTask,
  TaskContext,
  TaskOutcome,
  ValidatedTaskGraph,
} from './types.ts';

type InternalTaskState = 'pending' | 'running' | 'terminal';

export type EventEmitter = (event: LifecycleEvent) => void;

export interface ExecuteGraphParams {
  readonly graph: ValidatedTaskGraph;
  readonly emit: EventEmitter;
  readonly schedulerSignal?: AbortSignal;
  readonly runSignal?: AbortSignal;
}

function createDependencyView(
  task: NormalizedTask,
  outputs: ReadonlyMap<string, unknown>,
): Readonly<Record<string, unknown>> {
  const deps: Record<string, unknown> = {};
  for (const depId of task.dependencies) {
    Object.defineProperty(deps, depId, {
      value: outputs.get(depId),
      enumerable: true,
      writable: false,
      configurable: false,
    });
  }
  return Object.freeze(deps);
}

function waitForRetryDelay(delayMs: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }

  if (delayMs === 0) {
    return Promise.resolve().then(() => !signal.aborted);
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

export function executeTaskGraph(params: ExecuteGraphParams): Promise<ExecutionSummary> {
  const { graph, emit, schedulerSignal, runSignal } = params;
  const totalTasks = graph.tasksById.size;

  if (totalTasks === 0) {
    return Promise.resolve({
      success: true,
      outcomes: new Map<string, TaskOutcome>(),
      completionOrder: [],
    });
  }

  // Handle pre-aborted external signals before starting any task
  if (schedulerSignal?.aborted || runSignal?.aborted) {
    const outcomes = new Map<string, TaskOutcome>();
    for (const taskId of graph.topologicalOrder) {
      outcomes.set(taskId, {
        taskId,
        status: 'cancelled',
        attempts: 0,
      });
      emit({
        type: 'taskComplete',
        taskId,
        status: 'cancelled',
        attempts: 0,
      });
    }

    return Promise.resolve({
      success: false,
      outcomes,
      completionOrder: [],
    });
  }

  return new Promise<ExecutionSummary>((resolveRun) => {
    const internalAbortController = new AbortController();
    const internalSignal = internalAbortController.signal;

    const taskStates = new Map<string, InternalTaskState>();
    const remainingDeps = new Map<string, number>();
    const outcomes = new Map<string, TaskOutcome>();
    const outputs = new Map<string, unknown>();
    const completionOrder: string[] = [];
    const readyHeap = new MinHeap<string>(compareLexicographically);

    let activeCount = 0;
    let terminalCount = 0;
    let succeededCount = 0;
    let cancelled = false;
    let dispatching = false;
    let finished = false;

    for (const [taskId, task] of graph.tasksById) {
      taskStates.set(taskId, 'pending');
      const depCount = task.dependencies.length;
      remainingDeps.set(taskId, depCount);
      if (depCount === 0) {
        readyHeap.push(taskId);
      }
    }

    const cleanupExternalSignals = (): void => {
      schedulerSignal?.removeEventListener('abort', onExternalAbort);
      runSignal?.removeEventListener('abort', onExternalAbort);
    };

    const checkFinished = (): void => {
      if (finished || activeCount > 0 || terminalCount < totalTasks) {
        return;
      }

      finished = true;
      cleanupExternalSignals();
      resolveRun({
        success: succeededCount === totalTasks,
        outcomes,
        completionOrder,
      });
    };

    const recordTerminalOutcome = (outcome: TaskOutcome): boolean => {
      const currentState = taskStates.get(outcome.taskId);
      if (currentState === 'terminal') {
        return false;
      }

      if (currentState === 'running') {
        activeCount -= 1;
      }

      taskStates.set(outcome.taskId, 'terminal');
      terminalCount += 1;
      outcomes.set(outcome.taskId, outcome);

      if (outcome.status === 'succeeded') {
        succeededCount += 1;
        outputs.set(outcome.taskId, outcome.output);
        completionOrder.push(outcome.taskId);
      } else if (outcome.status === 'failed') {
        completionOrder.push(outcome.taskId);
      }

      emit({
        type: 'taskComplete',
        taskId: outcome.taskId,
        status: outcome.status,
        attempts: outcome.attempts,
      });

      return true;
    };

    const cancelRun = (reason?: unknown): void => {
      if (cancelled) {
        return;
      }

      cancelled = true;
      readyHeap.clear();

      // Settle all unstarted tasks as cancelled before notifying in-flight tasks
      for (const taskId of graph.topologicalOrder) {
        if (taskStates.get(taskId) === 'pending') {
          recordTerminalOutcome({
            taskId,
            status: 'cancelled',
            attempts: 0,
          });
        }
      }

      if (!internalSignal.aborted) {
        internalAbortController.abort(reason);
      }

      checkFinished();
    };

    const skipDependents = (failedTaskId: string): void => {
      const queue: string[] = [];
      const directDependents = graph.dependentsById.get(failedTaskId);
      if (directDependents !== undefined) {
        for (const dependentId of directDependents) {
          queue.push(dependentId);
        }
      }

      let head = 0;
      while (head < queue.length) {
        const dependentId = queue[head]!;
        head += 1;

        if (taskStates.get(dependentId) !== 'pending') {
          continue;
        }

        recordTerminalOutcome({
          taskId: dependentId,
          status: 'skipped',
          attempts: 0,
        });

        const nextDependents = graph.dependentsById.get(dependentId);
        if (nextDependents !== undefined) {
          for (const nextId of nextDependents) {
            if (taskStates.get(nextId) === 'pending') {
              queue.push(nextId);
            }
          }
        }
      }
    };

    const onExternalAbort = (): void => {
      const reason = schedulerSignal?.aborted
        ? schedulerSignal.reason
        : runSignal?.reason;
      cancelRun(reason);
    };

    schedulerSignal?.addEventListener('abort', onExternalAbort, { once: true });
    runSignal?.addEventListener('abort', onExternalAbort, { once: true });

    const runSingleTask = async (task: NormalizedTask): Promise<void> => {
      const maxAttempts = 1 + task.retry.maxRetries;
      const dependencyView = createDependencyView(task, outputs);
      let finalOutcome: TaskOutcome | undefined;

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        emit({
          type: 'taskStart',
          taskId: task.id,
          attempt,
        });

        const context: TaskContext = Object.freeze({
          taskId: task.id,
          attempt,
          signal: internalSignal,
          dependencies: dependencyView,
        });

        try {
          const output = await task.run(context);
          finalOutcome = {
            taskId: task.id,
            status: 'succeeded',
            attempts: attempt,
            output,
          };
          break;
        } catch (error: unknown) {
          if (cancelled || internalSignal.aborted) {
            finalOutcome = {
              taskId: task.id,
              status: 'cancelled',
              attempts: attempt,
            };
            break;
          }

          if (attempt < maxAttempts) {
            emit({
              type: 'taskRetry',
              taskId: task.id,
              attempt,
              error,
            });

            const shouldContinue = await waitForRetryDelay(
              task.retry.delayMs,
              internalSignal,
            );
            if (!shouldContinue || cancelled || internalSignal.aborted) {
              finalOutcome = {
                taskId: task.id,
                status: 'cancelled',
                attempts: attempt,
              };
              break;
            }
          } else {
            finalOutcome = {
              taskId: task.id,
              status: 'failed',
              attempts: attempt,
              error,
            };
            break;
          }
        }
      }

      if (finalOutcome === undefined) {
        finalOutcome = {
          taskId: task.id,
          status: 'cancelled',
          attempts: 0,
        };
      }

      recordTerminalOutcome(finalOutcome);

      if (finalOutcome.status === 'succeeded' && !cancelled) {
        const dependents = graph.dependentsById.get(task.id);
        if (dependents !== undefined) {
          for (const dependentId of dependents) {
            if (taskStates.get(dependentId) !== 'pending') {
              continue;
            }
            const nextRemaining = remainingDeps.get(dependentId)! - 1;
            remainingDeps.set(dependentId, nextRemaining);
            if (nextRemaining === 0) {
              readyHeap.push(dependentId);
            }
          }
        }
      } else if (finalOutcome.status === 'failed') {
        if (graph.failureMode === 'fail-fast') {
          cancelRun(finalOutcome.error);
        } else {
          skipDependents(task.id);
        }
      }

      dispatch();
    };

    const dispatch = (): void => {
      if (dispatching) {
        return;
      }

      dispatching = true;
      try {
        while (
          !cancelled &&
          activeCount < graph.concurrency &&
          readyHeap.size > 0
        ) {
          const taskId = readyHeap.pop()!;
          if (taskStates.get(taskId) !== 'pending') {
            continue;
          }

          const task = graph.tasksById.get(taskId)!;
          taskStates.set(taskId, 'running');
          activeCount += 1;

          void runSingleTask(task);
        }
      } finally {
        dispatching = false;
      }

      checkFinished();
    };

    dispatch();
  });
}
