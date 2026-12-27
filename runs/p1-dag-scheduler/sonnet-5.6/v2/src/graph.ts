import { CycleDetectedError, DuplicateTaskError, InvalidConfigError, UnknownDependencyError } from './errors.ts';
import { TaskIdQueue } from './task-id-queue.ts';
import type { TaskDefinition } from './types.ts';

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const depIdsByTaskId = new Map<string, readonly string[]>();
  for (const task of tasks) {
    validateTaskFields(task);
    if (depIdsByTaskId.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    depIdsByTaskId.set(task.id, task.deps ?? []);
  }

  for (const [taskId, depIds] of depIdsByTaskId) {
    for (const depId of depIds) {
      if (!depIdsByTaskId.has(depId)) {
        throw new UnknownDependencyError(taskId, depId);
      }
    }
  }

  // Cycle detection: depth-first search along dependencies with an explicit stack.
  const acyclicTaskIds = new Set<string>();
  const pathIdxByTaskId = new Map<string, number>();
  for (const rootTaskId of depIdsByTaskId.keys()) {
    if (acyclicTaskIds.has(rootTaskId)) {
      continue;
    }

    const taskPath = [{ taskId: rootTaskId, nextDepIdx: 0 }];
    pathIdxByTaskId.set(rootTaskId, 0);

    while (taskPath.length > 0) {
      const pathEntry = taskPath[taskPath.length - 1]!;
      const depId = depIdsByTaskId.get(pathEntry.taskId)![pathEntry.nextDepIdx];

      if (depId === undefined) {
        taskPath.pop();
        pathIdxByTaskId.delete(pathEntry.taskId);
        acyclicTaskIds.add(pathEntry.taskId);
        continue;
      }
      pathEntry.nextDepIdx += 1;

      const cycleStartIdx = pathIdxByTaskId.get(depId);
      if (cycleStartIdx !== undefined) {
        const cycleTaskIds = taskPath.slice(cycleStartIdx).map((entry) => entry.taskId);
        throw new CycleDetectedError([...cycleTaskIds, depId]);
      }

      if (!acyclicTaskIds.has(depId)) {
        pathIdxByTaskId.set(depId, taskPath.length);
        taskPath.push({ taskId: depId, nextDepIdx: 0 });
      }
    }
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const dependentIdsByTaskId = new Map<string, string[]>(tasks.map((task) => [task.id, []]));
  const pendingDepCountByTaskId = new Map<string, number>();
  const readyTaskIdQueue = new TaskIdQueue();
  for (const task of tasks) {
    const uniqueDepIds = new Set(task.deps);
    for (const depId of uniqueDepIds) {
      dependentIdsByTaskId.get(depId)!.push(task.id);
    }

    pendingDepCountByTaskId.set(task.id, uniqueDepIds.size);
    if (uniqueDepIds.size === 0) {
      readyTaskIdQueue.push(task.id);
    }
  }

  const sortedTaskIds: string[] = [];
  while (readyTaskIdQueue.size > 0) {
    const taskId = readyTaskIdQueue.pop()!;
    sortedTaskIds.push(taskId);

    for (const dependentId of dependentIdsByTaskId.get(taskId)!) {
      const pendingDepCount = pendingDepCountByTaskId.get(dependentId)! - 1;
      pendingDepCountByTaskId.set(dependentId, pendingDepCount);
      if (pendingDepCount === 0) {
        readyTaskIdQueue.push(dependentId);
      }
    }
  }

  return sortedTaskIds;
}

export function validateTaskFields(task: TaskDefinition): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }

  if (task.retry === undefined) {
    return;
  }
  const { maxRetries, delayMs } = task.retry;
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigError('retry', `Task ${task.id}: maxRetries must be an integer >= 0`);
  }
  if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError('retry', `Task ${task.id}: delayMs must be a finite number >= 0`);
  }
}
