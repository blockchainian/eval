import type { TaskGraph } from './graph.ts';
import { runTaskAttempts } from './task-attempts.ts';
import { TaskQueue } from './task-queue.ts';
import type { RunResult, SchedulerOptions, TaskListener, TaskResult } from './types.ts';

export function runTaskGraph(
  taskGraph: TaskGraph,
  schedulerOptions: SchedulerOptions,
  runSignal: AbortSignal | undefined,
  emitTaskEvent: TaskListener,
): Promise<RunResult> {
  const { tasksById, dependentsById } = taskGraph;
  const { concurrency = Infinity, failureMode = 'fail-fast' } = schedulerOptions;
  const failureController = new AbortController();
  const signals = [failureController.signal, schedulerOptions.signal, runSignal];
  const signal = AbortSignal.any(signals.filter((s): s is AbortSignal => s !== undefined));

  const pendingTaskIds = new Set(tasksById.keys());
  const readyQueue = new TaskQueue();
  const remainingCountById = new Map<string, number>();
  for (const [id, task] of tasksById) {
    const count = task.dependencies?.length ?? 0;
    remainingCountById.set(id, count);
    if (count === 0) {
      readyQueue.addTask(id);
    }
  }

  const results = new Map<string, TaskResult>();
  const completionOrder: string[] = [];
  let activeCount = 0;
  let success = true;

  function recordTaskResult(taskResult: TaskResult): void {
    const { taskId, status, attempts } = taskResult;
    results.set(taskId, taskResult);
    if (status !== 'succeeded') {
      success = false;
    }
    if (status === 'succeeded' || status === 'failed') {
      completionOrder.push(taskId);
    }
    emitTaskEvent({ type: 'complete', taskId, status, attempts });
  }

  function cancelPendingTasks(): void {
    for (const taskId of pendingTaskIds) {
      pendingTaskIds.delete(taskId);
      recordTaskResult({ taskId, status: 'cancelled', attempts: 0 });
    }
  }

  function skipDependents(failedTaskId: string): void {
    const stack = [failedTaskId];
    while (stack.length > 0) {
      const id = stack.pop()!;
      for (const taskId of dependentsById.get(id) ?? []) {
        if (pendingTaskIds.delete(taskId)) {
          stack.push(taskId);
          recordTaskResult({ taskId, status: 'skipped', attempts: 0 });
        }
      }
    }
  }

  function finishTask(taskResult: TaskResult): void {
    recordTaskResult(taskResult);
    if (signal.aborted) {
      return;
    }
    if (taskResult.status === 'failed') {
      if (failureMode === 'fail-fast') {
        failureController.abort();
      } else {
        skipDependents(taskResult.taskId);
      }
      return;
    }

    for (const id of dependentsById.get(taskResult.taskId) ?? []) {
      const remaining = remainingCountById.get(id)! - 1;
      remainingCountById.set(id, remaining);
      if (remaining === 0) {
        readyQueue.addTask(id);
      }
    }
  }

  if (signal.aborted) {
    cancelPendingTasks();
  } else {
    signal.addEventListener('abort', cancelPendingTasks, { once: true });
  }

  return new Promise((resolve, reject) => {
    function dispatchReadyTasks(): void {
      while (!signal.aborted && activeCount < concurrency) {
        const taskId = readyQueue.takeNextTask();
        if (taskId === undefined) {
          break;
        }

        pendingTaskIds.delete(taskId);
        activeCount++;
        const task = tasksById.get(taskId)!;
        runTaskAttempts(task, results, signal, emitTaskEvent, finishTask).then(() => {
          activeCount--;
          dispatchReadyTasks();
        }, reject);
      }

      if (activeCount === 0) {
        signal.removeEventListener('abort', cancelPendingTasks);
        resolve({ success, results, completionOrder });
      }
    }

    dispatchReadyTasks();
  });
}
