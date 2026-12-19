import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function validateTask(
  task: TaskDefinition,
  knownIds: ReadonlySet<string> | ReadonlyMap<string, unknown>,
): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }

  if (knownIds.has(task.id)) {
    throw new DuplicateTaskError(task.id);
  }

  if (task.retry !== undefined) {
    const maxRetries = task.retry?.maxRetries;
    if (typeof maxRetries !== 'number' || !Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
    }

    const { delayMs } = task.retry;
    if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
      throw new InvalidConfigError('retry', 'delayMs must be a finite non-negative number');
    }
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const dependencies = new Map<string, readonly string[]>();
  for (const task of tasks) {
    validateTask(task, dependencies);
    dependencies.set(task.id, task.deps ?? []);
  }

  for (const [taskId, deps] of dependencies) {
    for (const dependencyId of deps) {
      if (!dependencies.has(dependencyId)) {
        throw new UnknownDependencyError(taskId, dependencyId);
      }
    }
  }

  const visited = new Set<string>();
  const active = new Map<string, number>();
  for (const taskId of dependencies.keys()) {
    if (visited.has(taskId)) {
      continue;
    }

    const path = [{ id: taskId, deps: dependencies.get(taskId)![Symbol.iterator]() }];
    active.set(taskId, 0);

    while (path.length > 0) {
      const current = path[path.length - 1]!;
      const next = current.deps.next();
      if (next.done) {
        path.pop();
        active.delete(current.id);
        visited.add(current.id);
        continue;
      }

      const dependencyId = next.value;
      const cycleStart = active.get(dependencyId);
      if (cycleStart !== undefined) {
        const cycle = path.slice(cycleStart).map(({ id }) => id);
        cycle.push(dependencyId);
        throw new CycleDetectedError(cycle);
      }

      if (!visited.has(dependencyId)) {
        active.set(dependencyId, path.length);
        path.push({ id: dependencyId, deps: dependencies.get(dependencyId)![Symbol.iterator]() });
      }
    }
  }
}

class TaskIdQueue {
  readonly #heap: string[] = [];

  get size(): number {
    return this.#heap.length;
  }

  add(id: string): void {
    let index = this.#heap.length;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      const parentId = this.#heap[parent]!;
      if (parentId <= id) {
        break;
      }

      this.#heap[index] = parentId;
      index = parent;
    }

    this.#heap[index] = id;
  }

  take(): string | undefined {
    const first = this.#heap[0];
    const last = this.#heap.pop();
    if (last === undefined || this.#heap.length === 0) {
      return first;
    }

    let index = 0;
    while (2 * index + 1 < this.#heap.length) {
      let child = 2 * index + 1;
      const right = child + 1;
      if (right < this.#heap.length && this.#heap[right]! < this.#heap[child]!) {
        child = right;
      }

      const childId = this.#heap[child]!;
      if (last <= childId) {
        break;
      }

      this.#heap[index] = childId;
      index = child;
    }

    this.#heap[index] = last;
    return first;
  }
}

export function indexDependencies(tasks: Iterable<TaskDefinition>) {
  const ready = new TaskIdQueue();
  const inDegrees = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const task of tasks) {
    const deps = task.deps ?? [];
    inDegrees.set(task.id, deps.length);
    if (deps.length === 0) {
      ready.add(task.id);
    }

    for (const dependencyId of deps) {
      const children = dependents.get(dependencyId);
      if (children) {
        children.push(task.id);
      } else {
        dependents.set(dependencyId, [task.id]);
      }
    }
  }

  return { ready, inDegrees, dependents };
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const { ready, inDegrees, dependents } = indexDependencies(tasks);
  const order: string[] = [];
  while (ready.size > 0) {
    const taskId = ready.take()!;
    order.push(taskId);

    for (const dependent of dependents.get(taskId) ?? []) {
      const remaining = inDegrees.get(dependent)! - 1;
      inDegrees.set(dependent, remaining);
      if (remaining === 0) {
        ready.add(dependent);
      }
    }
  }

  return order;
}
