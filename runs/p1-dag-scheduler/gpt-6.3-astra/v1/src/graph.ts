import { createReadyQueue, validateTask } from './dependencies.ts';
import { CycleDetectedError, UnknownDependencyError } from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const dependencies = new Map<string, readonly string[]>();
  for (const task of tasks) {
    validateTask(task, dependencies);
    dependencies.set(task.id, task.deps ?? []);
  }

  for (const [id, deps] of dependencies) {
    for (const dependency of deps) {
      if (!dependencies.has(dependency)) {
        throw new UnknownDependencyError(id, dependency);
      }
    }
  }
  checkCycles(dependencies);
}

function checkCycles(dependencies: ReadonlyMap<string, readonly string[]>): void {
  const finished = new Set<string>();
  const active = new Map<string, number>();
  const path: { id: string; nextDependency: number }[] = [];

  function enter(id: string): void {
    active.set(id, path.length);
    path.push({ id, nextDependency: 0 });
  }

  for (const root of dependencies.keys()) {
    if (finished.has(root)) {
      continue;
    }

    // Keep the traversal stack explicit so long chains cannot overflow the call stack.
    enter(root);
    while (path.length > 0) {
      const current = path[path.length - 1]!;
      const deps = dependencies.get(current.id)!;
      if (current.nextDependency === deps.length) {
        path.pop();
        active.delete(current.id);
        finished.add(current.id);
        continue;
      }

      const dependency = deps[current.nextDependency++]!;
      const cycleStart = active.get(dependency);
      if (cycleStart !== undefined) {
        const cycle = path.slice(cycleStart).map(frame => frame.id);
        cycle.push(dependency);
        throw new CycleDetectedError(cycle);
      }
      if (!finished.has(dependency)) {
        enter(dependency);
      }
    }
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);
  const queue = createReadyQueue(tasks);
  const order: string[] = [];
  for (let id = queue.take(); id !== undefined; id = queue.take()) {
    order.push(id);
    queue.release(id);
  }
  return order;
}
