import { CycleDetectedError, DuplicateTaskError, UnknownDependencyError } from './errors.ts';
import { ReadyQueue } from './ready-queue.ts';
import { validateRetryPolicy, validateTaskId } from './task-config.ts';
import type { TaskDefinition } from './types.ts';

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const depsByTaskId = new Map<string, readonly string[]>();

  for (const task of tasks) {
    validateTaskId(task.id);
    if (depsByTaskId.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    validateRetryPolicy(task);
    depsByTaskId.set(task.id, task.deps ?? []);
  }

  for (const [taskId, deps] of depsByTaskId) {
    for (const depId of deps) {
      if (!depsByTaskId.has(depId)) {
        throw new UnknownDependencyError(taskId, depId);
      }
    }
  }

  const cycle = findCycle(depsByTaskId);
  if (cycle !== undefined) {
    throw new CycleDetectedError(cycle);
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const unmetDepCounts = new Map<string, number>();
  const dependentsByTaskId = new Map<string, string[]>(tasks.map((task) => [task.id, []]));
  const readyQueue = new ReadyQueue();

  for (const task of tasks) {
    const uniqueDeps = new Set(task.deps);
    unmetDepCounts.set(task.id, uniqueDeps.size);
    for (const depId of uniqueDeps) {
      dependentsByTaskId.get(depId)!.push(task.id);
    }
    if (uniqueDeps.size === 0) {
      readyQueue.push(task.id);
    }
  }

  const sortedIds: string[] = [];
  while (readyQueue.size > 0) {
    const taskId = readyQueue.pop()!;
    sortedIds.push(taskId);

    for (const dependentId of dependentsByTaskId.get(taskId)!) {
      const unmetDepCount = unmetDepCounts.get(dependentId)! - 1;
      unmetDepCounts.set(dependentId, unmetDepCount);
      if (unmetDepCount === 0) {
        readyQueue.push(dependentId);
      }
    }
  }

  return sortedIds;
}

/**
 * Depth-first search along dependency edges. It keeps its own stack so that
 * long dependency chains cannot overflow the call stack.
 */
function findCycle(depsByTaskId: ReadonlyMap<string, readonly string[]>): string[] | undefined {
  const exploredIds = new Set<string>();

  for (const rootId of depsByTaskId.keys()) {
    if (exploredIds.has(rootId)) {
      continue;
    }

    const path = [{ taskId: rootId, nextDepIndex: 0 }];
    const idsOnPath = new Set([rootId]);

    while (path.length > 0) {
      const current = path[path.length - 1]!;
      const depId = depsByTaskId.get(current.taskId)![current.nextDepIndex];
      current.nextDepIndex += 1;

      if (depId === undefined) {
        path.pop();
        idsOnPath.delete(current.taskId);
        exploredIds.add(current.taskId);
        continue;
      }

      if (idsOnPath.has(depId)) {
        const pathIds = path.map((entry) => entry.taskId);
        return [...pathIds.slice(pathIds.indexOf(depId)), depId];
      }

      if (!exploredIds.has(depId)) {
        path.push({ taskId: depId, nextDepIndex: 0 });
        idsOnPath.add(depId);
      }
    }
  }

  return undefined;
}
