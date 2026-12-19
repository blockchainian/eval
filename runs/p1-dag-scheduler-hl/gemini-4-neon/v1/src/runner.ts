import { insertSorted } from './graph.ts';
import type { NormalizedTask, ValidatedGraph } from './graph.ts';
import type {
  ExecutionSummary,
  TaskLifecycleEvent,
  TaskResult,
} from './types.ts';

type TaskRunState = 'pending' | 'running' | 'settled';

function createDependencyView(
  task: NormalizedTask,
  results: ReadonlyMap<string, TaskResult>
): Readonly<Record<string, unknown>> {
  const deps: Record<string, unknown> = {};

  for (const depId of task.dependencies) {
    Object.defineProperty(deps, depId, {
      value: results.get(depId)?.output,
      enumerable: true,
      writable: false,
      configurable: false,
    });
  }

  return Object.freeze(deps);
}

function waitCancellableDelay(
  delayMs: number,
  signal: AbortSignal
): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }

  if (delayMs === 0) {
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
  emit: (event: TaskLifecycleEvent) => void,
  externalSignals: readonly (AbortSignal | undefined)[]
): Promise<ExecutionSummary> {
  const totalTasks = graph.tasks.size;
  if (totalTasks === 0) {
    return Promise.resolve({
      succeeded: true,
      results: new Map<string, TaskResult>(),
      completionOrder: [],
    });
  }

  const runController = new AbortController();
  const taskStates = new Map<string, TaskRunState>();
  const remainingDeps = new Map<string, number>();
  const results = new Map<string, TaskResult>();
  const completionOrder: string[] = [];
  const readyQueue: string[] = [];

  for (const task of graph.tasks.values()) {
    taskStates.set(task.id, 'pending');
    remainingDeps.set(task.id, task.dependencies.length);
    if (task.dependencies.length === 0) {
      insertSorted(readyQueue, task.id);
    }
  }

  let activeCount = 0;
  let settledCount = 0;
  let isDispatching = false;
  let finished = false;

  const activeExternalSignals = externalSignals.filter(
    (sig): sig is AbortSignal => sig !== undefined
  );

  function settleTask(result: TaskResult): void {
    if (taskStates.get(result.taskId) === 'settled') {
      return;
    }

    taskStates.set(result.taskId, 'settled');
    results.set(result.taskId, result);
    settledCount += 1;

    if (result.status === 'succeeded' || result.status === 'failed') {
      completionOrder.push(result.taskId);
    }

    emit({
      type: 'task:complete',
      taskId: result.taskId,
      status: result.status,
      attempts: result.attempts,
    });
  }

  function cancelUnstartedTasks(): void {
    readyQueue.length = 0;

    for (const taskId of graph.topologicalOrder) {
      if (taskStates.get(taskId) === 'pending') {
        settleTask({
          taskId,
          status: 'cancelled',
          attempts: 0,
        });
      }
    }
  }

  if (activeExternalSignals.some((sig) => sig.aborted)) {
    runController.abort();
    cancelUnstartedTasks();
    return Promise.resolve({
      succeeded: false,
      results,
      completionOrder,
    });
  }

  return new Promise<ExecutionSummary>((resolve) => {
    const onExternalAbort = () => {
      triggerCancellation();
    };

    for (const sig of activeExternalSignals) {
      sig.addEventListener('abort', onExternalAbort, { once: true });
    }

    function cleanupSignals(): void {
      for (const sig of activeExternalSignals) {
        sig.removeEventListener('abort', onExternalAbort);
      }
    }

    function maybeFinish(): void {
      if (finished) {
        return;
      }

      if (settledCount === totalTasks && activeCount === 0) {
        finished = true;
        cleanupSignals();
        const succeeded = [...results.values()].every(
          (result) => result.status === 'succeeded'
        );
        resolve({
          succeeded,
          results,
          completionOrder,
        });
      }
    }

    function triggerCancellation(): void {
      if (!runController.signal.aborted) {
        runController.abort();
      }

      cancelUnstartedTasks();
      maybeFinish();
    }

    function skipDependents(failedTaskId: string): void {
      const toSkip = new Set<string>();
      const queue = [...graph.dependents.get(failedTaskId)!];

      while (queue.length > 0) {
        const dependentId = queue.shift()!;
        if (toSkip.has(dependentId)) {
          continue;
        }

        if (taskStates.get(dependentId) === 'pending') {
          toSkip.add(dependentId);
          for (const nextId of graph.dependents.get(dependentId)!) {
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
    }

    async function runTask(taskId: string): Promise<void> {
      const task = graph.tasks.get(taskId)!;
      const dependencies = createDependencyView(task, results);
      let attempt = 0;

      try {
        while (true) {
          if (runController.signal.aborted) {
            settleTask({
              taskId,
              status: 'cancelled',
              attempts: attempt,
            });
            return;
          }

          attempt += 1;
          emit({
            type: 'task:start',
            taskId,
            attempt,
          });

          let output: unknown;
          let failed = false;
          let caughtError: unknown;

          try {
            output = await task.run({
              taskId,
              attempt,
              signal: runController.signal,
              dependencies,
            });
          } catch (error) {
            failed = true;
            caughtError = error;
          }

          if (!failed) {
            settleTask({
              taskId,
              status: 'succeeded',
              attempts: attempt,
              output,
            });

            if (!runController.signal.aborted) {
              for (const dependentId of graph.dependents.get(taskId)!) {
                if (taskStates.get(dependentId) !== 'pending') {
                  continue;
                }

                const nextRemaining = remainingDeps.get(dependentId)! - 1;
                remainingDeps.set(dependentId, nextRemaining);
                if (nextRemaining === 0) {
                  insertSorted(readyQueue, dependentId);
                }
              }
            }

            return;
          }

          if (runController.signal.aborted) {
            settleTask({
              taskId,
              status: 'cancelled',
              attempts: attempt,
            });
            return;
          }

          if (attempt <= task.retry.maxRetries) {
            emit({
              type: 'task:retry',
              taskId,
              attempt,
              error: caughtError,
            });

            const delayCompleted = await waitCancellableDelay(
              task.retry.delayMs,
              runController.signal
            );
            if (!delayCompleted || runController.signal.aborted) {
              settleTask({
                taskId,
                status: 'cancelled',
                attempts: attempt,
              });
              return;
            }

            continue;
          }

          settleTask({
            taskId,
            status: 'failed',
            attempts: attempt,
            error: caughtError,
          });

          if (graph.config.failureMode === 'fail-fast') {
            triggerCancellation();
          } else {
            skipDependents(taskId);
          }

          return;
        }
      } finally {
        activeCount -= 1;
        dispatchReadyTasks();
      }
    }

    function dispatchReadyTasks(): void {
      if (isDispatching) {
        return;
      }

      isDispatching = true;
      try {
        while (
          !runController.signal.aborted &&
          activeCount < graph.config.concurrency &&
          readyQueue.length > 0
        ) {
          const taskId = readyQueue.shift()!;
          if (taskStates.get(taskId) !== 'pending') {
            continue;
          }

          taskStates.set(taskId, 'running');
          activeCount += 1;
          void runTask(taskId);
        }
      } finally {
        isDispatching = false;
      }

      maybeFinish();
    }

    dispatchReadyTasks();
  });
}
