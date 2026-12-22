import { CycleDetectedError, DuplicateTaskError, UnknownDependencyError } from './errors.ts';
import { ReadyQueue } from './ready-queue.ts';
import { validateRetryPolicy, validateTaskId } from './task-validation.ts';
import type { TaskDefinition } from './types.ts';

type DependencyMap = ReadonlyMap<string, readonly string[]>;

interface VisitFrame {
  readonly taskId: string;
  readonly dependencyIds: readonly string[];
  nextDependencyIndex: number;
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const dependenciesByTask = new Map<string, readonly string[]>();

  for (const task of tasks) {
    validateTaskId(task.id);

    if (dependenciesByTask.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    validateRetryPolicy(task.id, task.retry);
    dependenciesByTask.set(task.id, task.deps ?? []);
  }

  for (const [taskId, dependencyIds] of dependenciesByTask) {
    for (const dependencyId of dependencyIds) {
      if (!dependenciesByTask.has(dependencyId)) {
        throw new UnknownDependencyError(taskId, dependencyId);
      }
    }
  }

  const cycle = findCycle(dependenciesByTask);

  if (cycle !== undefined) {
    throw new CycleDetectedError(cycle);
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const unmetDependencyCounts = new Map<string, number>();
  const dependentsByTask = new Map<string, string[]>();
  const readyQueue = new ReadyQueue();

  for (const task of tasks) {
    dependentsByTask.set(task.id, []);
  }

  for (const task of tasks) {
    const dependencyIds = new Set(task.deps);
    unmetDependencyCounts.set(task.id, dependencyIds.size);

    for (const dependencyId of dependencyIds) {
      dependentsByTask.get(dependencyId)!.push(task.id);
    }

    if (dependencyIds.size === 0) {
      readyQueue.push(task.id);
    }
  }

  const sortedIds: string[] = [];

  while (readyQueue.size > 0) {
    const taskId = readyQueue.pop()!;
    sortedIds.push(taskId);

    for (const dependentId of dependentsByTask.get(taskId)!) {
      const unmetCount = unmetDependencyCounts.get(dependentId)! - 1;
      unmetDependencyCounts.set(dependentId, unmetCount);

      if (unmetCount === 0) {
        readyQueue.push(dependentId);
      }
    }
  }

  return sortedIds;
}

/** Depth-first search with an explicit stack, so long chains cannot overflow the call stack. */
function findCycle(dependenciesByTask: DependencyMap): string[] | undefined {
  const visitedIds = new Set<string>();

  for (const rootId of dependenciesByTask.keys()) {
    if (visitedIds.has(rootId)) {
      continue;
    }

    const path: VisitFrame[] = [createVisitFrame(rootId, dependenciesByTask)];
    const pathIds = new Set([rootId]);
    visitedIds.add(rootId);

    while (path.length > 0) {
      const frame = path[path.length - 1]!;

      // Every dependency has been explored, so leave this task.
      if (frame.nextDependencyIndex === frame.dependencyIds.length) {
        path.pop();
        pathIds.delete(frame.taskId);
        continue;
      }

      const dependencyId = frame.dependencyIds[frame.nextDependencyIndex]!;
      frame.nextDependencyIndex += 1;

      if (pathIds.has(dependencyId)) {
        const idsOnPath = path.map((pathFrame) => pathFrame.taskId);
        return [...idsOnPath.slice(idsOnPath.indexOf(dependencyId)), dependencyId];
      }

      if (!visitedIds.has(dependencyId)) {
        visitedIds.add(dependencyId);
        pathIds.add(dependencyId);
        path.push(createVisitFrame(dependencyId, dependenciesByTask));
      }
    }
  }

  return undefined;
}

function createVisitFrame(taskId: string, dependenciesByTask: DependencyMap): VisitFrame {
  return { taskId, dependencyIds: dependenciesByTask.get(taskId)!, nextDependencyIndex: 0 };
}
