import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { RetryPolicy, TaskDefinition } from './types.ts';

/** Checks everything about a task that does not depend on other tasks. */
export function validateTaskConfig(task: TaskDefinition): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }

  if (task.retry !== undefined) {
    validateRetryPolicy(task.id, task.retry);
  }
}

function validateRetryPolicy(taskId: string, retry: RetryPolicy): void {
  const { maxRetries, delayMs } = retry;

  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigError(
      'retry',
      `Task "${taskId}": retry.maxRetries must be an integer >= 0, got ${maxRetries}`,
    );
  }

  if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError(
      'retry',
      `Task "${taskId}": retry.delayMs must be a finite number >= 0, got ${delayMs}`,
    );
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const depsById = new Map<string, readonly string[]>();

  for (const task of tasks) {
    validateTaskConfig(task);
    if (depsById.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    depsById.set(task.id, task.deps ?? []);
  }

  for (const [taskId, deps] of depsById) {
    for (const depId of deps) {
      if (!depsById.has(depId)) {
        throw new UnknownDependencyError(taskId, depId);
      }
    }
  }

  const cycle = findCycle(depsById);
  if (cycle !== undefined) {
    throw new CycleDetectedError(cycle);
  }
}

/**
 * Depth-first search along dependency edges.
 * Keeps an explicit path so that long dependency chains cannot overflow the call stack.
 */
function findCycle(depsById: ReadonlyMap<string, readonly string[]>): string[] | undefined {
  const acyclicIds = new Set<string>();

  for (const rootId of depsById.keys()) {
    if (acyclicIds.has(rootId)) {
      continue;
    }

    // `path` leads from the root to the current task; the map holds the dependencies
    // still to be visited for each task on that path.
    const path = [rootId];
    const unvisitedDepsOnPath = new Map<string, string[]>();
    unvisitedDepsOnPath.set(rootId, [...(depsById.get(rootId) ?? [])].reverse());

    while (path.length > 0) {
      const currentId = path[path.length - 1]!;
      const depId = unvisitedDepsOnPath.get(currentId)!.pop();

      if (depId === undefined) {
        path.pop();
        unvisitedDepsOnPath.delete(currentId);
        acyclicIds.add(currentId);
        continue;
      }

      if (unvisitedDepsOnPath.has(depId)) {
        return [...path.slice(path.indexOf(depId)), depId];
      }

      if (!acyclicIds.has(depId)) {
        path.push(depId);
        unvisitedDepsOnPath.set(depId, [...(depsById.get(depId) ?? [])].reverse());
      }
    }
  }

  return undefined;
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const dependentsById = collectDependents(tasks);
  const unmetDepCounts = new Map<string, number>();
  const readyIds: string[] = [];

  for (const task of tasks) {
    const depCount = new Set(task.deps).size;
    unmetDepCounts.set(task.id, depCount);
    if (depCount === 0) {
      insertSorted(readyIds, task.id);
    }
  }

  const sortedIds: string[] = [];
  while (readyIds.length > 0) {
    const taskId = readyIds.shift()!;
    sortedIds.push(taskId);

    for (const dependentId of dependentsById.get(taskId) ?? []) {
      const unmetDepCount = unmetDepCounts.get(dependentId)! - 1;
      unmetDepCounts.set(dependentId, unmetDepCount);
      if (unmetDepCount === 0) {
        insertSorted(readyIds, dependentId);
      }
    }
  }

  return sortedIds;
}

/** Maps each task ID to the IDs of the tasks that directly depend on it. */
export function collectDependents(tasks: Iterable<TaskDefinition>): Map<string, string[]> {
  const dependentsById = new Map<string, string[]>();

  for (const task of tasks) {
    for (const depId of new Set(task.deps)) {
      const dependents = dependentsById.get(depId);
      if (dependents === undefined) {
        dependentsById.set(depId, [task.id]);
      } else {
        dependents.push(task.id);
      }
    }
  }

  return dependentsById;
}

/** Inserts an ID into an array that is already in lexicographical order. */
export function insertSorted(sortedIds: string[], id: string): void {
  let low = 0;
  let high = sortedIds.length;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (sortedIds[middle]! < id) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  sortedIds.splice(low, 0, id);
}
