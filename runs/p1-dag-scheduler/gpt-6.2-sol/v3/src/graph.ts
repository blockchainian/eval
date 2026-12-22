import { CycleDetectedError, DuplicateTaskError, UnknownDependencyError } from './errors.ts';
import { ReadyQueue } from './ready-queue.ts';
import { validateRetry, validateTaskId } from './task-validation.ts';
import type { TaskDefinition } from './types.ts';

interface DependencyFrame {
  readonly taskId: string;
  readonly dependencies: Iterator<string>;
}

function validateAcyclic(tasks: ReadonlyMap<string, TaskDefinition>): void {
  const checked = new Set<string>();
  const active = new Map<string, number>();
  const path: DependencyFrame[] = [];

  function enter(task: TaskDefinition): void {
    active.set(task.id, path.length);
    path.push({ taskId: task.id, dependencies: (task.deps ?? [])[Symbol.iterator]() });
  }

  for (const task of tasks.values()) {
    if (checked.has(task.id)) {
      continue;
    }

    enter(task);
    while (path.length > 0) {
      const frame = path[path.length - 1]!;
      const dependency = frame.dependencies.next();
      if (dependency.done) {
        checked.add(frame.taskId);
        active.delete(frame.taskId);
        path.pop();
        continue;
      }

      const dependencyId = dependency.value;
      const cycleStart = active.get(dependencyId);
      if (cycleStart !== undefined) {
        const cycle = path.slice(cycleStart).map(({ taskId }) => taskId);
        cycle.push(dependencyId);
        throw new CycleDetectedError(cycle);
      }

      if (!checked.has(dependencyId)) {
        enter(tasks.get(dependencyId)!);
      }
    }
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const tasksById = new Map<string, TaskDefinition>();
  for (const task of tasks) {
    validateTaskId(task.id);
    if (tasksById.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    validateRetry(task.retry);
    tasksById.set(task.id, task);
  }

  for (const task of tasks) {
    for (const dependencyId of task.deps ?? []) {
      if (!tasksById.has(dependencyId)) {
        throw new UnknownDependencyError(task.id, dependencyId);
      }
    }
  }

  validateAcyclic(tasksById);
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const ready = new ReadyQueue();
  const remainingDependencies = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const task of tasks) {
    const dependencies = task.deps ?? [];
    remainingDependencies.set(task.id, dependencies.length);
    if (dependencies.length === 0) {
      ready.add(task.id);
    }

    for (const dependencyId of dependencies) {
      const existingDependents = dependents.get(dependencyId);
      if (existingDependents === undefined) {
        dependents.set(dependencyId, [task.id]);
      } else {
        existingDependents.push(task.id);
      }
    }
  }

  const order: string[] = [];
  for (let taskId = ready.take(); taskId !== undefined; taskId = ready.take()) {
    order.push(taskId);
    for (const dependentId of dependents.get(taskId) ?? []) {
      const remaining = remainingDependencies.get(dependentId)! - 1;
      remainingDependencies.set(dependentId, remaining);
      if (remaining === 0) {
        ready.add(dependentId);
      }
    }
  }

  return order;
}
