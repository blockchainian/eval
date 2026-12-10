import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function validateTask(
  task: TaskDefinition,
  registered: ReadonlyMap<string, unknown>,
): void {
  const { id } = task;
  if (typeof id !== 'string' || id.trim().length === 0) {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
  if (registered.has(id)) {
    throw new DuplicateTaskError(id);
  }

  const { retry } = task;
  if (retry === undefined) {
    return;
  }
  if (retry === null || !Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
  }
  if (retry.delayMs !== undefined && (!Number.isFinite(retry.delayMs) || retry.delayMs < 0)) {
    throw new InvalidConfigError('retry', 'delayMs must be a finite non-negative number');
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

  const visited = new Set<string>();
  const active = new Set<string>();
  for (const { id, deps } of tasks) {
    if (visited.has(id)) {
      continue;
    }

    const path = [{ id, remaining: (deps ?? []).values() }];
    active.add(id);
    while (path.length > 0) {
      const frame = path[path.length - 1]!;
      const next = frame.remaining.next();
      if (next.done) {
        path.pop();
        active.delete(frame.id);
        visited.add(frame.id);
        continue;
      }

      const dependency = next.value;
      if (active.has(dependency)) {
        const start = path.findIndex((step) => step.id === dependency);
        throw new CycleDetectedError([...path.slice(start).map((step) => step.id), dependency]);
      }
      if (!visited.has(dependency)) {
        path.push({ id: dependency, remaining: (registered.get(dependency)!.deps ?? []).values() });
        active.add(dependency);
      }
    }
  }
}

// A min-heap keeps the smallest ready ID available as new tasks become ready.
class ReadyQueue {
  private readonly ids: string[] = [];

  get size(): number {
    return this.ids.length;
  }

  push(id: string): void {
    const ids = this.ids;
    let position = ids.length;
    while (position > 0) {
      const parent = Math.floor((position - 1) / 2);
      const parentId = ids[parent]!;
      if (parentId <= id) {
        break;
      }
      ids[position] = parentId;
      position = parent;
    }
    ids[position] = id;
  }

  pop(): string | undefined {
    const ids = this.ids;
    const first = ids[0];
    const last = ids.pop();
    if (last === undefined || ids.length === 0) {
      return first;
    }

    let position = 0;
    let child = 1;
    while (child < ids.length) {
      const right = child + 1;
      if (right < ids.length && ids[right]! < ids[child]!) {
        child = right;
      }
      const childId = ids[child]!;
      if (last <= childId) {
        break;
      }
      ids[position] = childId;
      position = child;
      child = position * 2 + 1;
    }
    ids[position] = last;
    return first;
  }
}

export function indexDependencies(tasks: Iterable<TaskDefinition>) {
  const ready = new ReadyQueue();
  const remaining = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const task of tasks) {
    const { id } = task;
    const deps = task.deps ?? [];
    remaining.set(id, deps.length);
    if (deps.length === 0) {
      ready.push(id);
    }
    for (const dependency of deps) {
      const children = dependents.get(dependency);
      if (children === undefined) {
        dependents.set(dependency, [id]);
      } else {
        children.push(id);
      }
    }
  }

  return { ready, remaining, dependents };
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const { ready, remaining, dependents } = indexDependencies(tasks);
  const order: string[] = [];
  while (ready.size > 0) {
    const id = ready.pop()!;
    order.push(id);

    for (const dependent of dependents.get(id) ?? []) {
      const count = remaining.get(dependent)! - 1;
      remaining.set(dependent, count);
      if (count === 0) {
        ready.push(dependent);
      }
    }
  }
  return order;
}
