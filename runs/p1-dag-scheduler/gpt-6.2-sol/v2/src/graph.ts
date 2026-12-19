import { indexDependents } from './dependencies.ts';
import { CycleDetectedError, UnknownDependencyError } from './errors.ts';
import { ReadyQueue } from './ready-queue.ts';
import { validateTask } from './task-config.ts';
import type { TaskDefinition } from './types.ts';

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const registered = new Map<string, TaskDefinition>();
  for (const task of tasks) {
    validateTask(task, registered);
    registered.set(task.id, task);
  }

  for (const { id, deps = [] } of tasks) {
    for (const dependency of deps) {
      if (!registered.has(dependency)) {
        throw new UnknownDependencyError(id, dependency);
      }
    }
  }

  const visited = new Set<string>();
  const active = new Map<string, number>();
  for (const task of tasks) {
    if (visited.has(task.id)) {
      continue;
    }

    const stack = [{ id: task.id, deps: (task.deps ?? []).values() }];
    active.set(task.id, 0);
    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;
      const next = frame.deps.next();
      if (next.done) {
        stack.pop();
        active.delete(frame.id);
        visited.add(frame.id);
        continue;
      }

      const dependency = next.value;
      const cycleStart = active.get(dependency);
      if (cycleStart !== undefined) {
        throw new CycleDetectedError([...stack.slice(cycleStart).map(({ id }) => id), dependency]);
      }
      if (!visited.has(dependency)) {
        active.set(dependency, stack.length);
        stack.push({ id: dependency, deps: (registered.get(dependency)!.deps ?? []).values() });
      }
    }
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const dependents = indexDependents(tasks);
  const remaining = new Map<string, number>();
  const ready = new ReadyQueue();
  for (const { id, deps = [] } of tasks) {
    remaining.set(id, deps.length);
    if (deps.length === 0) {
      ready.add(id);
    }
  }

  const order: string[] = [];
  for (let id = ready.take(); id !== undefined; id = ready.take()) {
    order.push(id);
    for (const dependent of dependents.get(id) ?? []) {
      const count = remaining.get(dependent)! - 1;
      remaining.set(dependent, count);
      if (count === 0) {
        ready.add(dependent);
      }
    }
  }
  return order;
}
