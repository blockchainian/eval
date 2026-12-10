import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { TaskDefinition } from './types.ts';

/** @internal */
export function validateTask(task: TaskDefinition, registered: ReadonlyMap<string, unknown>): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }

  if (registered.has(task.id)) {
    throw new DuplicateTaskError(task.id);
  }

  if (task.retry !== undefined) {
    const { maxRetries, delayMs } = task.retry ?? { maxRetries: NaN };

    if (!Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
    }

    if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
      throw new InvalidConfigError('retry', 'delayMs must be a finite non-negative number');
    }
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const registered = new Map<string, TaskDefinition>();

  for (const task of tasks) {
    validateTask(task, registered);
    registered.set(task.id, task);
  }

  for (const task of tasks) {
    for (const dependencyId of task.deps ?? []) {
      if (!registered.has(dependencyId)) {
        throw new UnknownDependencyError(task.id, dependencyId);
      }
    }
  }

  const visited = new Set<string>();
  const active = new Map<string, number>();

  for (const task of tasks) {
    if (visited.has(task.id)) {
      continue;
    }

    const path = [{ id: task.id, dependencies: (task.deps ?? []).values() }];
    active.set(task.id, 0);

    while (path.length > 0) {
      const current = path[path.length - 1]!;
      const next = current.dependencies.next();

      if (next.done) {
        visited.add(current.id);
        active.delete(current.id);
        path.pop();
        continue;
      }

      const dependencyId = next.value;
      const cycleStart = active.get(dependencyId);

      if (cycleStart !== undefined) {
        const cycle = path.slice(cycleStart).map(({ id }) => id);
        throw new CycleDetectedError([...cycle, dependencyId]);
      }

      if (!visited.has(dependencyId)) {
        const dependency = registered.get(dependencyId)!;
        active.set(dependencyId, path.length);
        path.push({ id: dependencyId, dependencies: (dependency.deps ?? []).values() });
      }
    }
  }
}

/** @internal */
export function indexDependencies(tasks: readonly TaskDefinition[]): {
  remaining: Map<string, number>;
  dependents: Map<string, string[]>;
} {
  const remaining = new Map<string, number>();
  const dependents = new Map(tasks.map(({ id }) => [id, [] as string[]]));

  for (const { id, deps } of tasks) {
    const uniqueDependencies = new Set(deps);
    remaining.set(id, uniqueDependencies.size);

    for (const dependencyId of uniqueDependencies) {
      dependents.get(dependencyId)!.push(id);
    }
  }

  return { remaining, dependents };
}

/** @internal */
export class ReadyQueue {
  private readonly ids: string[] = [];

  add(id: string): void {
    const ids = this.ids;
    let index = ids.length;
    ids.push(id);

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      const parentId = ids[parent]!;

      if (parentId <= id) {
        break;
      }

      ids[index] = parentId;
      index = parent;
    }

    ids[index] = id;
  }

  take(): string | undefined {
    const ids = this.ids;
    const first = ids[0];
    const last = ids.pop();

    if (last === undefined || ids.length === 0) {
      return first;
    }

    let index = 0;

    while (index * 2 + 1 < ids.length) {
      const left = index * 2 + 1;
      const right = left + 1;
      const child = right < ids.length && ids[right]! < ids[left]! ? right : left;
      const childId = ids[child]!;

      if (last <= childId) {
        break;
      }

      ids[index] = childId;
      index = child;
    }

    ids[index] = last;
    return first;
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const { remaining, dependents } = indexDependencies(tasks);
  const ready = new ReadyQueue();
  const order: string[] = [];

  for (const [id, count] of remaining) {
    if (count === 0) {
      ready.add(id);
    }
  }

  for (let id = ready.take(); id !== undefined; id = ready.take()) {
    order.push(id);

    for (const dependent of dependents.get(id)!) {
      const count = remaining.get(dependent)! - 1;
      remaining.set(dependent, count);

      if (count === 0) {
        ready.add(dependent);
      }
    }
  }

  return order;
}
