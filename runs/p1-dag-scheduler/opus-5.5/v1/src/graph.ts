import { CycleDetectedError, DuplicateTaskError, InvalidConfigError, UnknownDependencyError } from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Validates the fields of a single task that do not depend on other tasks. */
export function validateTaskConfig(task: TaskDefinition): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }
  const retry = task.retry;
  if (retry === undefined) return;
  if (!Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', `Task "${task.id}": retry.maxRetries must be an integer >= 0`);
  }
  if (retry.delayMs !== undefined && !(Number.isFinite(retry.delayMs) && retry.delayMs >= 0)) {
    throw new InvalidConfigError('retry', `Task "${task.id}": retry.delayMs must be a finite number >= 0`);
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const byId = new Map<string, TaskDefinition>();
  for (const task of tasks) {
    validateTaskConfig(task);
    if (byId.has(task.id)) throw new DuplicateTaskError(task.id);
    byId.set(task.id, task);
  }

  for (const task of tasks) {
    for (const depId of task.deps ?? []) {
      if (!byId.has(depId)) throw new UnknownDependencyError(task.id, depId);
    }
  }

  const cycle = findCycle(tasks);
  if (cycle) throw new CycleDetectedError(cycle);
}

/** Iterative DFS along task -> dependency edges; returns the first cycle found, closed on its start node. */
function findCycle(tasks: readonly TaskDefinition[]): string[] | undefined {
  const depsOf = new Map(tasks.map((t) => [t.id, t.deps ?? []] as const));
  const state = new Map<string, 'visiting' | 'done'>();

  for (const root of tasks) {
    if (state.has(root.id)) continue;
    const path: string[] = [root.id];
    const cursors: number[] = [0];
    state.set(root.id, 'visiting');

    while (path.length > 0) {
      const top = path.length - 1;
      const node = path[top]!;
      const deps = depsOf.get(node)!;
      const index = cursors[top]!;
      if (index >= deps.length) {
        state.set(node, 'done');
        path.pop();
        cursors.pop();
        continue;
      }
      cursors[top] = index + 1;
      const dep = deps[index]!;
      const depState = state.get(dep);
      if (depState === 'visiting') {
        return [...path.slice(path.indexOf(dep)), dep];
      }
      if (depState === undefined) {
        state.set(dep, 'visiting');
        path.push(dep);
        cursors.push(0);
      }
    }
  }
  return undefined;
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const task of tasks) {
    const deps = new Set(task.deps ?? []);
    inDegree.set(task.id, deps.size);
    for (const dep of deps) {
      const list = dependents.get(dep);
      if (list) list.push(task.id);
      else dependents.set(dep, [task.id]);
    }
  }

  const ready = new SortedIdQueue();
  for (const [id, degree] of inDegree) if (degree === 0) ready.push(id);

  const order: string[] = [];
  while (ready.size > 0) {
    const id = ready.shift();
    order.push(id);
    for (const dependent of dependents.get(id) ?? []) {
      const remaining = inDegree.get(dependent)! - 1;
      inDegree.set(dependent, remaining);
      if (remaining === 0) ready.push(dependent);
    }
  }
  return order;
}

/** Ascending queue of task IDs; `shift` always yields the lexicographically smallest ID. */
export class SortedIdQueue {
  readonly #ids: string[] = [];

  get size(): number {
    return this.#ids.length;
  }

  push(id: string): void {
    let low = 0;
    let high = this.#ids.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (compareIds(this.#ids[mid]!, id) < 0) low = mid + 1;
      else high = mid;
    }
    this.#ids.splice(low, 0, id);
  }

  shift(): string {
    const id = this.#ids.shift();
    if (id === undefined) throw new Error('SortedIdQueue is empty');
    return id;
  }
}
