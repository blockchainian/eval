import { buildGraph, validateTask } from './dependencies.ts';
import { CycleDetectedError, UnknownDependencyError } from './errors.ts';
import type { TaskDefinition } from './types.ts';

function checkCycles(tasks: ReadonlyMap<string, TaskDefinition>): void {
  const finished = new Set<string>();
  const path: string[] = [];
  // Each active task records where to resume after visiting a dependency.
  const nextIndex = new Map<string, number>();
  for (const root of tasks.keys()) {
    if (finished.has(root)) {
      continue;
    }

    path.push(root);
    while (path.length > 0) {
      const id = path.at(-1)!;
      const index = nextIndex.get(id) ?? 0;
      const dep = tasks.get(id)!.deps?.[index];
      if (dep === undefined) {
        path.pop();
        nextIndex.delete(id);
        finished.add(id);
        continue;
      }

      nextIndex.set(id, index + 1);
      if (nextIndex.has(dep)) {
        throw new CycleDetectedError([...path.slice(path.indexOf(dep)), dep]);
      }
      if (!finished.has(dep)) {
        path.push(dep);
      }
    }
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const registered = new Map<string, TaskDefinition>();
  for (const task of tasks) {
    validateTask(task, registered);
    registered.set(task.id, task);
  }

  for (const { id, deps } of tasks) {
    for (const dep of deps ?? []) {
      if (!registered.has(dep)) {
        throw new UnknownDependencyError(id, dep);
      }
    }
  }
  checkCycles(registered);
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);
  const { ready, releaseDependents } = buildGraph(tasks);
  const order: string[] = [];

  while (ready.size > 0) {
    const id = ready.pop()!;
    order.push(id);
    releaseDependents(id);
  }
  return order;
}
