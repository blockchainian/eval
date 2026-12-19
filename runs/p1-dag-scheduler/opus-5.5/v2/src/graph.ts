import { CycleDetectedError, DuplicateTaskError, UnknownDependencyError } from './errors.ts';
import { compareIds, insertSorted } from './ordering.ts';
import type { TaskDefinition } from './types.ts';
import { validateTaskFields } from './validation.ts';

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const ids = new Set<string>();
  for (const task of tasks) {
    validateTaskFields(task);
    if (ids.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    ids.add(task.id);
  }

  for (const task of tasks) {
    for (const depId of task.deps ?? []) {
      if (!ids.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
    }
  }

  const { order, depsById } = sortByKahn(tasks);
  if (order.length < tasks.length) {
    throw new CycleDetectedError(findCycle(depsById, new Set(order)));
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  return sortByKahn(tasks).order;
}

/**
 * Kahn's algorithm that always takes the lexicographically smallest ready ID.
 * Tasks on or behind a cycle never become ready and are left out of `order`.
 */
function sortByKahn(tasks: readonly TaskDefinition[]): {
  order: string[];
  depsById: Map<string, readonly string[]>;
} {
  const depsById = new Map<string, readonly string[]>();
  const dependents = new Map<string, string[]>();
  const unresolved = new Map<string, number>();
  for (const task of tasks) {
    const deps = [...new Set(task.deps ?? [])];
    depsById.set(task.id, deps);
    unresolved.set(task.id, deps.length);
    for (const depId of deps) {
      const list = dependents.get(depId);
      if (list) {
        list.push(task.id);
      } else {
        dependents.set(depId, [task.id]);
      }
    }
  }

  const ready = tasks.filter((task) => unresolved.get(task.id) === 0).map((task) => task.id);
  ready.sort(compareIds);

  const order: string[] = [];
  while (ready.length > 0) {
    const id = ready.shift() as string;
    order.push(id);
    for (const dependent of dependents.get(id) ?? []) {
      const remaining = (unresolved.get(dependent) as number) - 1;
      unresolved.set(dependent, remaining);
      if (remaining === 0) {
        insertSorted(ready, dependent);
      }
    }
  }

  return { order, depsById };
}

/**
 * Every unsorted task has at least one unsorted dependency, so following those
 * edges from the smallest unsorted ID must eventually revisit a task.
 */
function findCycle(depsById: ReadonlyMap<string, readonly string[]>, sorted: ReadonlySet<string>): string[] {
  const unsorted = [...depsById.keys()].filter((id) => !sorted.has(id)).sort(compareIds);
  const path: string[] = [];
  const positions = new Map<string, number>();

  let current = unsorted[0] as string;
  while (!positions.has(current)) {
    positions.set(current, path.length);
    path.push(current);
    current = (depsById.get(current) ?? []).find((depId) => !sorted.has(depId)) as string;
  }

  return [...path.slice(positions.get(current)), current];
}
