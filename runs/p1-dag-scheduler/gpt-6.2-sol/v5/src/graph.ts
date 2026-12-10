import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function validateTask(
  task: TaskDefinition,
  registered: Pick<ReadonlySet<string>, 'has'>,
): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
  if (registered.has(task.id)) {
    throw new DuplicateTaskError(task.id);
  }

  if (task.retry !== undefined) {
    const maxRetries = task.retry?.maxRetries;
    const delayMs = task.retry?.delayMs;
    if (maxRetries === undefined || !Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
    }
    if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
      throw new InvalidConfigError('retry', 'delayMs must be a non-negative finite number');
    }
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const dependencies = new Map<string, readonly string[]>();

  for (const task of tasks) {
    validateTask(task, dependencies);
    dependencies.set(task.id, task.deps ?? []);
  }

  for (const [id, deps] of dependencies) {
    for (const dep of deps) {
      if (!dependencies.has(dep)) {
        throw new UnknownDependencyError(id, dep);
      }
    }
  }

  const visited = new Set<string>();
  const active = new Set<string>();

  for (const id of dependencies.keys()) {
    if (visited.has(id)) continue;

    const path = [{ id, deps: dependencies.get(id)!.values() }];
    visited.add(id);
    active.add(id);

    while (path.length > 0) {
      const current = path[path.length - 1];
      const next = current.deps.next();

      if (next.done) {
        active.delete(current.id);
        path.pop();
        continue;
      }

      const dep = next.value;
      if (active.has(dep)) {
        const start = path.findIndex((entry) => entry.id === dep);
        throw new CycleDetectedError([...path.slice(start).map((entry) => entry.id), dep]);
      }
      if (!visited.has(dep)) {
        visited.add(dep);
        active.add(dep);
        path.push({ id: dep, deps: dependencies.get(dep)!.values() });
      }
    }
  }
}

export function indexDependents(tasks: Iterable<TaskDefinition>): Map<string, string[]> {
  const dependents = new Map<string, string[]>();

  for (const task of tasks) {
    for (const dep of task.deps ?? []) {
      const children = dependents.get(dep);
      if (children) {
        children.push(task.id);
      } else {
        dependents.set(dep, [task.id]);
      }
    }
  }

  return dependents;
}

/** A min-heap of task IDs using JavaScript string comparison. */
export class ReadyQueue {
  readonly #ids: string[] = [];

  push(id: string): void {
    const ids = this.#ids;
    let index = ids.length;
    ids.push(id);

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (ids[parent] <= id) break;

      ids[index] = ids[parent];
      index = parent;
    }

    ids[index] = id;
  }

  pop(): string | undefined {
    const ids = this.#ids;
    const first = ids[0];
    const last = ids.pop();
    if (last === undefined || ids.length === 0) return first;

    let index = 0;
    let child = 1;

    while (child < ids.length) {
      const right = child + 1;
      if (right < ids.length && ids[right] < ids[child]) child = right;
      if (last <= ids[child]) break;

      ids[index] = ids[child];
      index = child;
      child = index * 2 + 1;
    }

    ids[index] = last;
    return first;
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const dependents = indexDependents(tasks);
  const remaining = new Map<string, number>();
  const ready = new ReadyQueue();

  for (const { id, deps } of tasks) {
    const count = deps?.length ?? 0;
    remaining.set(id, count);
    if (count === 0) ready.push(id);
  }

  const order: string[] = [];
  for (let id = ready.pop(); id !== undefined; id = ready.pop()) {
    order.push(id);

    for (const child of dependents.get(id) ?? []) {
      const count = remaining.get(child)! - 1;
      remaining.set(child, count);
      if (count === 0) ready.push(child);
    }
  }

  return order;
}
