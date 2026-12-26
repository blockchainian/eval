import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import { IdHeap } from './id-heap.ts';
import type { RetryPolicy, TaskDefinition } from './types.ts';

export function validateTaskId(id: string): void {
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }
}

export function validateRetryPolicy(retry: RetryPolicy | undefined): void {
  if (retry === undefined) {
    return;
  }

  const { maxRetries, delayMs } = retry;
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigError('retry', 'retry.maxRetries must be an integer >= 0');
  }
  if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError('retry', 'retry.delayMs must be a finite number >= 0');
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const dependenciesByTaskId = new Map<string, readonly string[]>();

  for (const task of tasks) {
    validateTaskId(task.id);
    if (dependenciesByTaskId.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    validateRetryPolicy(task.retry);
    dependenciesByTaskId.set(task.id, task.deps ?? []);
  }

  for (const [taskId, dependencyIds] of dependenciesByTaskId) {
    for (const dependencyId of dependencyIds) {
      if (!dependenciesByTaskId.has(dependencyId)) {
        throw new UnknownDependencyError(taskId, dependencyId);
      }
    }
  }

  const cycle = findCycle(dependenciesByTaskId);
  if (cycle !== undefined) {
    throw new CycleDetectedError(cycle);
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const unmetDependencyCounts = new Map<string, number>();
  const dependentIdsByTaskId = new Map<string, string[]>();
  for (const task of tasks) {
    dependentIdsByTaskId.set(task.id, []);
  }

  const readyTaskIds = new IdHeap();
  for (const task of tasks) {
    const dependencyIds = new Set(task.deps);
    unmetDependencyCounts.set(task.id, dependencyIds.size);
    for (const dependencyId of dependencyIds) {
      dependentIdsByTaskId.get(dependencyId)!.push(task.id);
    }
    if (dependencyIds.size === 0) {
      readyTaskIds.push(task.id);
    }
  }

  const sortedTaskIds: string[] = [];
  while (readyTaskIds.size > 0) {
    const taskId = readyTaskIds.pop()!;
    sortedTaskIds.push(taskId);

    for (const dependentId of dependentIdsByTaskId.get(taskId)!) {
      const unmetDependencyCount = unmetDependencyCounts.get(dependentId)! - 1;
      unmetDependencyCounts.set(dependentId, unmetDependencyCount);
      if (unmetDependencyCount === 0) {
        readyTaskIds.push(dependentId);
      }
    }
  }

  return sortedTaskIds;
}

/**
 * Depth-first search along dependencies, using an explicit stack so that long
 * chains cannot overflow the call stack.
 */
function findCycle(
  dependenciesByTaskId: ReadonlyMap<string, readonly string[]>,
): string[] | undefined {
  const visitedTaskIds = new Set<string>();

  for (const rootTaskId of dependenciesByTaskId.keys()) {
    if (visitedTaskIds.has(rootTaskId)) {
      continue;
    }

    // `path` is a Set for constant-time membership; it keeps insertion order.
    const path = new Set<string>();
    const stack: { taskId: string; nextDependencyIndex: number }[] = [];
    const enterTask = (taskId: string): void => {
      visitedTaskIds.add(taskId);
      path.add(taskId);
      stack.push({ taskId, nextDependencyIndex: 0 });
    };

    enterTask(rootTaskId);
    while (stack.length > 0) {
      const currentVisit = stack[stack.length - 1]!;
      const dependencyIds = dependenciesByTaskId.get(currentVisit.taskId)!;

      if (currentVisit.nextDependencyIndex === dependencyIds.length) {
        path.delete(currentVisit.taskId);
        stack.pop();
        continue;
      }

      const dependencyId = dependencyIds[currentVisit.nextDependencyIndex]!;
      currentVisit.nextDependencyIndex += 1;

      if (path.has(dependencyId)) {
        const pathTaskIds = [...path];
        return [...pathTaskIds.slice(pathTaskIds.indexOf(dependencyId)), dependencyId];
      }
      if (!visitedTaskIds.has(dependencyId)) {
        enterTask(dependencyId);
      }
    }
  }

  return undefined;
}
