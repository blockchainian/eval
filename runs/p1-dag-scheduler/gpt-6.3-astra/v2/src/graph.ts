import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import { TaskGraph } from './task-graph.ts';
import type { TaskDefinition } from './types.ts';

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const tasksById = new Map<string, TaskDefinition>();
  for (const task of tasks) {
    validateTask(task, tasksById);
    tasksById.set(task.id, task);
  }

  for (const task of tasks) {
    for (const dependencyId of task.deps ?? []) {
      if (!tasksById.has(dependencyId)) {
        throw new UnknownDependencyError(task.id, dependencyId);
      }
    }
  }

  checkForCycles(tasksById);
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);
  const graph = new TaskGraph(tasks);
  const order: string[] = [];
  while (true) {
    const taskId = graph.takeReady();
    if (taskId === undefined) {
      return order;
    }
    order.push(taskId);
    graph.releaseDependents(taskId);
  }
}

export function validateTask(
  task: TaskDefinition,
  registered: ReadonlyMap<string, TaskDefinition>,
): void {
  const { id, retry } = task;
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
  if (registered.has(id)) {
    throw new DuplicateTaskError(id);
  }
  if (retry === undefined) {
    return;
  }

  if (!Number.isInteger(retry?.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
  }
  const { delayMs } = retry;
  if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError('retry', 'delayMs must be a finite non-negative number');
  }
}

function checkForCycles(tasksById: ReadonlyMap<string, TaskDefinition>): void {
  const checkedIds = new Set<string>();
  const pathIndexById = new Map<string, number>();
  const path: { task: TaskDefinition; nextDependencyIndex: number }[] = [];

  for (const root of tasksById.values()) {
    if (checkedIds.has(root.id)) {
      continue;
    }

    pathIndexById.set(root.id, 0);
    path.push({ task: root, nextDependencyIndex: 0 });
    while (path.length > 0) {
      const frame = path[path.length - 1]!;
      const dependencyId = frame.task.deps?.[frame.nextDependencyIndex];
      if (dependencyId === undefined) {
        path.pop();
        pathIndexById.delete(frame.task.id);
        checkedIds.add(frame.task.id);
        continue;
      }

      frame.nextDependencyIndex++;
      const cycleStart = pathIndexById.get(dependencyId);
      if (cycleStart !== undefined) {
        const cycle = path.slice(cycleStart).map(({ task }) => task.id);
        cycle.push(dependencyId);
        throw new CycleDetectedError(cycle);
      }
      if (!checkedIds.has(dependencyId)) {
        pathIndexById.set(dependencyId, path.length);
        path.push({ task: tasksById.get(dependencyId)!, nextDependencyIndex: 0 });
      }
    }
  }
}
