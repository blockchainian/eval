import { ReadyQueue } from './queue.ts';
import type { TaskDefinition } from './types.ts';

export function indexDependencies(tasks: Iterable<TaskDefinition>) {
  const ready = new ReadyQueue();
  const remaining = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const { id, deps } of tasks) {
    const unique = new Set(deps);
    remaining.set(id, unique.size);
    if (unique.size === 0) {
      ready.push(id);
    }

    if (!dependents.has(id)) {
      dependents.set(id, []);
    }
    for (const dep of unique) {
      const children = dependents.get(dep) ?? [];
      children.push(id);
      dependents.set(dep, children);
    }
  }

  function releaseDependents(id: string) {
    for (const child of dependents.get(id)!) {
      const count = remaining.get(child)! - 1;
      remaining.set(child, count);
      if (count === 0) {
        ready.push(child);
      }
    }
  }

  return { ready, dependents, releaseDependents };
}
