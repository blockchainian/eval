import { CycleError } from './errors.ts';
import { insertSorted } from './ordering.ts';

/**
 * Orders task IDs so every dependency precedes its dependents, breaking ties
 * by the smallest ID. Throws a CycleError if the graph has a cycle.
 * Every dependency must be a key of `dependencies`.
 */
export function sortTopologically(dependencies: ReadonlyMap<string, readonly string[]>): string[] {
  const remaining = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const [id, deps] of dependencies) {
    remaining.set(id, deps.length);
    dependents.set(id, []);
  }
  for (const [id, deps] of dependencies) {
    for (const dep of deps) {
      dependents.get(dep)!.push(id);
    }
  }

  const ready: string[] = [];
  for (const [id, count] of remaining) {
    if (count === 0) {
      insertSorted(ready, id);
    }
  }

  const order: string[] = [];
  while (ready.length > 0) {
    const id = ready.shift()!;
    order.push(id);
    remaining.delete(id);
    for (const dependent of dependents.get(id)!) {
      const count = remaining.get(dependent)! - 1;
      remaining.set(dependent, count);
      if (count === 0) {
        insertSorted(ready, dependent);
      }
    }
  }

  if (remaining.size > 0) {
    throw new CycleError(findCycle(dependencies, new Set(remaining.keys())));
  }

  return order;
}

/**
 * Walks unsorted tasks from the smallest ID along their smallest unsorted
 * dependency. Every unsorted task has one, so the walk must revisit a task.
 */
function findCycle(dependencies: ReadonlyMap<string, readonly string[]>, unsorted: ReadonlySet<string>): string[] {
  const path: string[] = [];
  const positions = new Map<string, number>();
  let current = [...unsorted].sort()[0]!;

  while (!positions.has(current)) {
    positions.set(current, path.length);
    path.push(current);
    current = dependencies.get(current)!.filter((dep) => unsorted.has(dep)).sort()[0]!;
  }

  return [...path.slice(positions.get(current)), current];
}
