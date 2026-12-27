import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import { TaskIdHeap } from './task-id-heap.ts';
import type { TaskDefinition } from './types.ts';

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const taskById = new Map<string, TaskDefinition>();
  for (const task of tasks) {
    validateTaskConfig(task);
    if (taskById.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    taskById.set(task.id, task);
  }

  for (const task of tasks) {
    for (const depId of task.deps ?? []) {
      if (!taskById.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
    }
  }

  const cycle = findCycle(taskById);
  if (cycle !== undefined) {
    throw new CycleDetectedError(cycle);
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  // A repeated dep is counted and released once per occurrence, so the counts stay balanced.
  const remainingDepCountByTaskId = new Map<string, number>();
  const dependentIdsByTaskId = new Map<string, string[]>();
  for (const task of tasks) {
    dependentIdsByTaskId.set(task.id, []);
  }
  for (const task of tasks) {
    const depIds = task.deps ?? [];
    remainingDepCountByTaskId.set(task.id, depIds.length);
    for (const depId of depIds) {
      dependentIdsByTaskId.get(depId)!.push(task.id);
    }
  }

  const readyTaskIds = new TaskIdHeap();
  for (const [taskId, remainingDepCount] of remainingDepCountByTaskId) {
    if (remainingDepCount === 0) {
      readyTaskIds.push(taskId);
    }
  }

  const sortedTaskIds: string[] = [];
  while (readyTaskIds.size > 0) {
    const taskId = readyTaskIds.pop()!;
    sortedTaskIds.push(taskId);

    for (const dependentId of dependentIdsByTaskId.get(taskId)!) {
      const remainingDepCount = remainingDepCountByTaskId.get(dependentId)! - 1;
      remainingDepCountByTaskId.set(dependentId, remainingDepCount);
      if (remainingDepCount === 0) {
        readyTaskIds.push(dependentId);
      }
    }
  }

  return sortedTaskIds;
}

export function validateTaskConfig(task: TaskDefinition): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }

  if (task.retry === undefined) {
    return;
  }

  const { maxRetries, delayMs } = task.retry;
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigError(
      'retry',
      `Task "${task.id}" retry.maxRetries must be a non-negative integer`,
    );
  }
  if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError(
      'retry',
      `Task "${task.id}" retry.delayMs must be a non-negative finite number`,
    );
  }
}

/** Depth-first search along deps, using an explicit path so deep graphs cannot overflow the stack. */
function findCycle(taskById: ReadonlyMap<string, TaskDefinition>): string[] | undefined {
  const visitedTaskIds = new Set<string>();

  for (const rootId of taskById.keys()) {
    if (visitedTaskIds.has(rootId)) {
      continue;
    }

    visitedTaskIds.add(rootId);
    const pathTaskIds = [rootId];
    const nextDepIdxByPathTaskId = new Map([[rootId, 0]]);

    while (pathTaskIds.length > 0) {
      const taskId = pathTaskIds.at(-1)!;
      const nextDepIdx = nextDepIdxByPathTaskId.get(taskId)!;
      const depId = taskById.get(taskId)!.deps?.[nextDepIdx];

      if (depId === undefined) {
        pathTaskIds.pop();
        nextDepIdxByPathTaskId.delete(taskId);
        continue;
      }
      nextDepIdxByPathTaskId.set(taskId, nextDepIdx + 1);

      if (nextDepIdxByPathTaskId.has(depId)) {
        return [...pathTaskIds.slice(pathTaskIds.indexOf(depId)), depId];
      }
      if (!visitedTaskIds.has(depId)) {
        visitedTaskIds.add(depId);
        pathTaskIds.push(depId);
        nextDepIdxByPathTaskId.set(depId, 0);
      }
    }
  }

  return undefined;
}
