import { CycleDetectedError, DuplicateTaskError, InvalidConfigError, UnknownDependencyError } from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Validates the parts of a task that do not depend on other tasks: its id and retry policy. */
export function validateTask(task: TaskDefinition): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }

  if (task.retry === undefined) {
    return;
  }

  const { maxRetries, delayMs } = task.retry;
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigError('retry', `Task "${task.id}": retry.maxRetries must be an integer >= 0`);
  }
  if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError('retry', `Task "${task.id}": retry.delayMs must be a finite number >= 0`);
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const ids = new Set<string>();
  for (const task of tasks) {
    validateTask(task);
    if (ids.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    ids.add(task.id);
  }

  for (const task of tasks) {
    for (const depId of task.deps ?? []) {
      if (!ids.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
    }
  }

  const cycle = findCycle(tasks);
  if (cycle !== undefined) {
    throw new CycleDetectedError(cycle);
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const task of tasks) {
    inDegree.set(task.id, 0);
    dependents.set(task.id, []);
  }
  for (const task of tasks) {
    for (const depId of new Set(task.deps ?? [])) {
      inDegree.set(task.id, (inDegree.get(task.id) ?? 0) + 1);
      dependents.get(depId)?.push(task.id);
    }
  }

  const ready = tasks.map((task) => task.id).filter((id) => inDegree.get(id) === 0);
  ready.sort(compareIds);

  const order: string[] = [];
  while (ready.length > 0) {
    const id = ready.shift() as string;
    order.push(id);

    for (const dependentId of dependents.get(id) ?? []) {
      const remaining = (inDegree.get(dependentId) ?? 0) - 1;
      inDegree.set(dependentId, remaining);
      if (remaining === 0) {
        insertSorted(ready, dependentId);
      }
    }
  }

  return order;
}

/** Inserts `id` into an array already sorted by `compareIds`, keeping it sorted. */
export function insertSorted(sorted: string[], id: string): void {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (compareIds(sorted[mid] as string, id) < 0) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  sorted.splice(low, 0, id);
}

/**
 * Finds the first cycle reachable by a depth-first walk over tasks in registration order,
 * following each task's deps in listed order. Returns it closed, e.g. ['a', 'b', 'a'].
 */
function findCycle(tasks: readonly TaskDefinition[]): string[] | undefined {
  const depsById = new Map<string, readonly string[]>();
  for (const task of tasks) {
    depsById.set(task.id, task.deps ?? []);
  }

  const visited = new Set<string>();
  const onPath = new Set<string>();

  for (const root of tasks) {
    if (visited.has(root.id)) {
      continue;
    }

    const path: string[] = [root.id];
    const nextDepIndex: number[] = [0];
    onPath.add(root.id);

    while (path.length > 0) {
      const top = path.length - 1;
      const id = path[top] as string;
      const deps = depsById.get(id) ?? [];
      const index = nextDepIndex[top] as number;

      if (index >= deps.length) {
        path.pop();
        nextDepIndex.pop();
        onPath.delete(id);
        visited.add(id);
        continue;
      }

      nextDepIndex[top] = index + 1;
      const depId = deps[index] as string;
      if (onPath.has(depId)) {
        return [...path.slice(path.indexOf(depId)), depId];
      }
      if (!visited.has(depId)) {
        path.push(depId);
        nextDepIndex.push(0);
        onPath.add(depId);
      }
    }
  }

  return undefined;
}
