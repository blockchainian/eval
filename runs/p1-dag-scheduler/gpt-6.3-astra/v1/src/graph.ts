import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import { ReadyQueue } from './ready.ts';
import type { TaskDefinition } from './types.ts';

export function validateTask(
  task: TaskDefinition,
  registered: ReadonlyMap<string, TaskDefinition>,
): void {
  const { id } = task;
  if (typeof id !== 'string' || id.trim().length === 0) {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
  if (registered.has(id)) {
    throw new DuplicateTaskError(id);
  }

  const retry = task.retry;
  if (retry === undefined) {
    return;
  }
  if (!Number.isInteger(retry?.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
  }
  const { delayMs } = retry;
  if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError('retry', 'delayMs must be finite and non-negative');
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const registered = new Map<string, TaskDefinition>();
  for (const task of tasks) {
    validateTask(task, registered);
    registered.set(task.id, task);
  }

  for (const task of tasks) {
    for (const dependency of task.deps ?? []) {
      if (!registered.has(dependency)) {
        throw new UnknownDependencyError(task.id, dependency);
      }
    }
  }
  checkCycles(registered);
}

function checkCycles(registered: ReadonlyMap<string, TaskDefinition>): void {
  const finished = new Set<string>();
  const positions = new Map<string, number>();
  const path: { id: string; nextDependency: number }[] = [];

  for (const root of registered.keys()) {
    if (finished.has(root)) {
      continue;
    }
    positions.set(root, 0);
    path.push({ id: root, nextDependency: 0 });

    while (path.length > 0) {
      const frame = path[path.length - 1]!;
      const deps = registered.get(frame.id)!.deps ?? [];
      if (frame.nextDependency === deps.length) {
        finished.add(frame.id);
        positions.delete(frame.id);
        path.pop();
        continue;
      }

      const dependency = deps[frame.nextDependency++]!;
      if (finished.has(dependency)) {
        continue;
      }
      const start = positions.get(dependency);
      if (start !== undefined) {
        const cycle = path.slice(start).map(entry => entry.id);
        cycle.push(dependency);
        throw new CycleDetectedError(cycle);
      }
      positions.set(dependency, path.length);
      path.push({ id: dependency, nextDependency: 0 });
    }
  }
}

/** Build fresh dependency counts and reverse edges for a validated graph. */
export function createGraph(tasks: readonly TaskDefinition[]) {
  const remaining = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const task of tasks) {
    dependents.set(task.id, []);
  }
  for (const task of tasks) {
    const dependencies = new Set(task.deps);
    remaining.set(task.id, dependencies.size);
    for (const dependency of dependencies) {
      dependents.get(dependency)!.push(task.id);
    }
  }

  const ready = new ReadyQueue();
  for (const [id, count] of remaining) {
    if (count === 0) {
      ready.push(id);
    }
  }

  function releaseDependents(id: string): void {
    for (const dependent of dependents.get(id)!) {
      const count = remaining.get(dependent)! - 1;
      remaining.set(dependent, count);
      if (count === 0) {
        ready.push(dependent);
      }
    }
  }

  return { ready, dependents, releaseDependents };
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);
  const { ready, releaseDependents } = createGraph(tasks);
  const order: string[] = [];
  for (let id = ready.pop(); id !== undefined; id = ready.pop()) {
    order.push(id);
    releaseDependents(id);
  }
  return order;
}
