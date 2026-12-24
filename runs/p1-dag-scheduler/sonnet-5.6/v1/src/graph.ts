import { CycleDetectedError, DuplicateTaskError, UnknownDependencyError } from './errors.ts';
import { IdQueue } from './id-queue.ts';
import { checkRetryPolicy, checkTaskId } from './task-checks.ts';
import type { TaskDefinition } from './types.ts';

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  // Per-task checks
  const depsById = new Map<string, readonly string[]>();
  for (const task of tasks) {
    checkTaskId(task.id);
    if (depsById.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    checkRetryPolicy(task);
    depsById.set(task.id, task.deps ?? []);
  }

  // Dependency references
  for (const [taskId, deps] of depsById) {
    for (const dependencyId of deps) {
      if (!depsById.has(dependencyId)) {
        throw new UnknownDependencyError(taskId, dependencyId);
      }
    }
  }

  checkAcyclic(depsById);
}

// Iterative depth-first search, so long chains cannot overflow the call stack.
function checkAcyclic(depsById: ReadonlyMap<string, readonly string[]>): void {
  const finishedIds = new Set<string>();
  const pathIds = new Set<string>();

  for (const rootId of depsById.keys()) {
    if (finishedIds.has(rootId)) {
      continue;
    }

    const path = [{ taskId: rootId, nextDepIndex: 0 }];
    pathIds.add(rootId);
    while (path.length > 0) {
      const frame = path[path.length - 1]!;
      const dependencyId = depsById.get(frame.taskId)![frame.nextDepIndex];
      frame.nextDepIndex += 1;

      if (dependencyId === undefined) {
        path.pop();
        pathIds.delete(frame.taskId);
        finishedIds.add(frame.taskId);
      } else if (pathIds.has(dependencyId)) {
        const cycleStart = path.findIndex((step) => step.taskId === dependencyId);
        const cycle = path.slice(cycleStart).map((step) => step.taskId);
        throw new CycleDetectedError([...cycle, dependencyId]);
      } else if (!finishedIds.has(dependencyId)) {
        path.push({ taskId: dependencyId, nextDepIndex: 0 });
        pathIds.add(dependencyId);
      }
    }
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  // Count unmet dependencies and index dependents
  const unmetCounts = new Map<string, number>();
  const dependentsById = new Map<string, string[]>(tasks.map((task) => [task.id, []]));
  const readyIds = new IdQueue();
  for (const task of tasks) {
    const deps = new Set(task.deps);
    unmetCounts.set(task.id, deps.size);
    for (const dependencyId of deps) {
      dependentsById.get(dependencyId)!.push(task.id);
    }
    if (deps.size === 0) {
      readyIds.push(task.id);
    }
  }

  // Emit the smallest ready id until none remain
  const sortedIds: string[] = [];
  while (readyIds.size > 0) {
    const taskId = readyIds.pop()!;
    sortedIds.push(taskId);
    for (const dependentId of dependentsById.get(taskId)!) {
      const unmetCount = unmetCounts.get(dependentId)! - 1;
      unmetCounts.set(dependentId, unmetCount);
      if (unmetCount === 0) {
        readyIds.push(dependentId);
      }
    }
  }

  return sortedIds;
}
