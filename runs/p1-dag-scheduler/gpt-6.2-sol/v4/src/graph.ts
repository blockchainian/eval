import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function validateTask(task: TaskDefinition, registered: Pick<ReadonlySet<string>, 'has'>): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }

  if (registered.has(task.id)) {
    throw new DuplicateTaskError(task.id);
  }

  const retry = task.retry;
  if (retry === undefined) return;

  if (retry === null || !Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
  }

  const delay = retry.delayMs;
  if (delay !== undefined && (!Number.isFinite(delay) || delay < 0)) {
    throw new InvalidConfigError('retry', 'delayMs must be a finite non-negative number');
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const byId = new Map<string, TaskDefinition>();
  for (const task of tasks) {
    validateTask(task, byId);
    byId.set(task.id, task);
  }

  for (const task of tasks) {
    for (const depId of task.deps ?? []) {
      if (!byId.has(depId)) throw new UnknownDependencyError(task.id, depId);
    }
  }

  const visited = new Set<string>();
  const active = new Map<string, number>();
  const stack: { id: string; deps: Iterator<string> }[] = [];

  function visit(id: string): void {
    active.set(id, stack.length);
    stack.push({ id, deps: (byId.get(id)?.deps ?? []).values() });
  }

  for (const { id } of tasks) {
    if (visited.has(id)) continue;
    visit(id);

    while (stack.length > 0) {
      const current = stack[stack.length - 1]!;
      const dependency = current.deps.next();

      if (dependency.done) {
        stack.pop();
        active.delete(current.id);
        visited.add(current.id);
        continue;
      }

      const depId = dependency.value;
      const cycleStart = active.get(depId);
      if (cycleStart !== undefined) {
        const cycle = stack.slice(cycleStart).map(frame => frame.id);
        throw new CycleDetectedError([...cycle, depId]);
      }

      if (!visited.has(depId)) visit(depId);
    }
  }
}

export function buildDependents(tasks: readonly TaskDefinition[]): Map<string, string[]> {
  const dependents = new Map<string, string[]>();

  for (const task of tasks) {
    for (const depId of task.deps ?? []) {
      const children = dependents.get(depId);
      if (children) children.push(task.id);
      else dependents.set(depId, [task.id]);
    }
  }

  return dependents;
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const dependents = buildDependents(tasks);
  const remaining = new Map<string, number>();
  const ready = new ReadyQueue();

  for (const task of tasks) {
    const count = task.deps?.length ?? 0;
    remaining.set(task.id, count);
    if (count === 0) ready.push(task.id);
  }

  const order: string[] = [];
  for (let id = ready.pop(); id !== undefined; id = ready.pop()) {
    order.push(id);

    for (const dependent of dependents.get(id) ?? []) {
      const count = remaining.get(dependent)! - 1;
      remaining.set(dependent, count);
      if (count === 0) ready.push(dependent);
    }
  }

  return order;
}

export class ReadyQueue {
  private readonly heap: string[] = [];

  push(id: string): void {
    const heap = this.heap;
    let index = heap.length;
    heap.push(id);

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      const parentId = heap[parent]!;
      if (parentId <= id) break;

      heap[index] = parentId;
      index = parent;
    }

    heap[index] = id;
  }

  pop(): string | undefined {
    const heap = this.heap;
    const first = heap[0];
    const last = heap.pop();
    if (heap.length === 0 || last === undefined) return first;

    let index = 0;
    while (index * 2 + 1 < heap.length) {
      const left = index * 2 + 1;
      const right = left + 1;
      const child = right < heap.length && heap[right]! < heap[left]! ? right : left;
      const childId = heap[child]!;
      if (last <= childId) break;

      heap[index] = childId;
      index = child;
    }

    heap[index] = last;
    return first;
  }
}
