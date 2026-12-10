import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function validateTaskRegistration(
  task: TaskDefinition,
  registered: { has(id: string): boolean },
): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
  if (registered.has(task.id)) {
    throw new DuplicateTaskError(task.id);
  }

  if (task.retry !== undefined) {
    const { maxRetries, delayMs } = task.retry ?? {};
    if (maxRetries === undefined || !Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
    }
    if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
      throw new InvalidConfigError('retry', 'delayMs must be a finite non-negative number');
    }
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const byId = new Map<string, TaskDefinition>();
  for (const task of tasks) {
    validateTaskRegistration(task, byId);
    byId.set(task.id, task);
  }
  for (const task of tasks) {
    for (const dependency of task.deps ?? []) {
      if (!byId.has(dependency)) {
        throw new UnknownDependencyError(task.id, dependency);
      }
    }
  }

  const visited = new Set<string>();
  const pathIndices = new Map<string, number>();
  for (const { id } of tasks) {
    if (visited.has(id)) continue;

    const stack = [{ id, dependencies: (byId.get(id)!.deps ?? []).values() }];
    pathIndices.set(id, 0);
    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      const next = frame.dependencies.next();
      if (next.done) {
        stack.pop();
        pathIndices.delete(frame.id);
        visited.add(frame.id);
        continue;
      }

      const dependency = next.value;
      const cycleStart = pathIndices.get(dependency);
      if (cycleStart !== undefined) {
        const cycle = stack.slice(cycleStart).map(({ id }) => id);
        throw new CycleDetectedError([...cycle, dependency]);
      }
      if (!visited.has(dependency)) {
        pathIndices.set(dependency, stack.length);
        stack.push({ id: dependency, dependencies: (byId.get(dependency)!.deps ?? []).values() });
      }
    }
  }
}

export function buildDependencyIndex(tasks: readonly TaskDefinition[]): {
  dependents: Map<string, string[]>;
  remaining: Map<string, number>;
  ready: ReadyQueue;
} {
  const dependents = new Map<string, string[]>();
  const remaining = new Map<string, number>();
  const ready = new ReadyQueue();

  for (const task of tasks) {
    const { id } = task;
    const deps = task.deps ?? [];
    remaining.set(id, deps.length);
    if (deps.length === 0) {
      ready.push(id);
    }
    for (const dependency of deps) {
      const children = dependents.get(dependency);
      if (children) {
        children.push(id);
      } else {
        dependents.set(dependency, [id]);
      }
    }
  }
  return { dependents, remaining, ready };
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);
  const { dependents, remaining, ready } = buildDependencyIndex(tasks);
  const order: string[] = [];

  while (ready.size > 0) {
    const id = ready.pop();
    order.push(id);
    releaseDependents(id, dependents, remaining, ready);
  }
  return order;
}

export function releaseDependents(
  id: string,
  dependents: ReadonlyMap<string, string[]>,
  remaining: Map<string, number>,
  ready: ReadyQueue,
): void {
  for (const dependent of dependents.get(id) ?? []) {
    const count = remaining.get(dependent)! - 1;
    remaining.set(dependent, count);
    if (count === 0) {
      ready.push(dependent);
    }
  }
}

class ReadyQueue {
  private readonly heap: string[] = [];

  get size(): number {
    return this.heap.length;
  }

  push(id: string): void {
    const heap = this.heap;
    let index = heap.length;
    heap.push(id);
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (heap[parent] <= id) break;
      heap[index] = heap[parent];
      index = parent;
    }
    heap[index] = id;
  }

  pop(): string {
    const heap = this.heap;
    const smallest = heap[0];
    const last = heap.pop()!;
    if (heap.length === 0) return smallest;

    let index = 0;
    while (2 * index + 1 < heap.length) {
      let child = 2 * index + 1;
      const right = child + 1;
      if (right < heap.length && heap[right] < heap[child]) {
        child = right;
      }
      if (last <= heap[child]) break;
      heap[index] = heap[child];
      index = child;
    }
    heap[index] = last;
    return smallest;
  }
}
