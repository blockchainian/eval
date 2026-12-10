import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { TaskDefinition } from './types.ts';

/** Throws `InvalidConfigError('id', ...)` unless `id` is a non-blank string. */
export function assertValidTaskId(id: unknown): void {
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigError('id', `Task id must be a non-empty string, got ${JSON.stringify(id)}`);
  }
}

/** Throws `InvalidConfigError('retry', ...)` if a provided retry policy is malformed. */
export function assertValidRetry(task: TaskDefinition): void {
  if (task.retry === undefined) {
    return;
  }

  const { maxRetries, delayMs } = task.retry;
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigError(
      'retry',
      `Task "${task.id}": retry.maxRetries must be a finite integer >= 0, got ${String(maxRetries)}`,
    );
  }

  if (delayMs !== undefined && (typeof delayMs !== 'number' || !Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError(
      'retry',
      `Task "${task.id}": retry.delayMs must be a finite number >= 0, got ${String(delayMs)}`,
    );
  }
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function findCycle(tasks: readonly TaskDefinition[]): string[] | undefined {
  const depsById = new Map(tasks.map((task) => [task.id, task.deps ?? []]));
  const finished = new Set<string>();
  const path: string[] = [];
  const onPath = new Set<string>();

  const visit = (id: string): string[] | undefined => {
    path.push(id);
    onPath.add(id);

    for (const depId of depsById.get(id) ?? []) {
      if (onPath.has(depId)) {
        return [...path.slice(path.indexOf(depId)), depId];
      }
      if (!finished.has(depId)) {
        const cycle = visit(depId);
        if (cycle) {
          return cycle;
        }
      }
    }

    path.pop();
    onPath.delete(id);
    finished.add(id);
    return undefined;
  };

  for (const task of tasks) {
    if (!finished.has(task.id)) {
      const cycle = visit(task.id);
      if (cycle) {
        return cycle;
      }
    }
  }
  return undefined;
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const ids = new Set<string>();
  for (const task of tasks) {
    assertValidTaskId(task.id);
    if (ids.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    ids.add(task.id);
    assertValidRetry(task);
  }

  for (const task of tasks) {
    for (const depId of task.deps ?? []) {
      if (!ids.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
    }
  }

  const cycle = findCycle(tasks);
  if (cycle) {
    throw new CycleDetectedError(cycle);
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const remainingDeps = new Map<string, number>();
  const dependents = new Map<string, string[]>(tasks.map((task) => [task.id, []]));
  for (const task of tasks) {
    const deps = new Set(task.deps ?? []);
    remainingDeps.set(task.id, deps.size);
    for (const depId of deps) {
      dependents.get(depId)?.push(task.id);
    }
  }

  const ready = tasks.filter((task) => remainingDeps.get(task.id) === 0).map((task) => task.id);
  const order: string[] = [];
  while (ready.length > 0) {
    ready.sort(compareIds);
    const id = ready.shift() as string;
    order.push(id);

    for (const dependentId of dependents.get(id) ?? []) {
      const left = (remainingDeps.get(dependentId) ?? 0) - 1;
      remainingDeps.set(dependentId, left);
      if (left === 0) {
        ready.push(dependentId);
      }
    }
  }
  return order;
}
