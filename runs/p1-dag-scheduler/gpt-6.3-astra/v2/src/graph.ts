import { CycleDetectedError, UnknownDependencyError } from './errors.ts';
import { ReadyQueue } from './ready.ts';
import type { TaskDefinition } from './types.ts';
import { validateTask } from './validation.ts';

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const registered = new Map<string, TaskDefinition>();
  for (const task of tasks) {
    validateTask(task, registered);
    registered.set(task.id, task);
  }

  for (const task of tasks) {
    for (const dep of task.deps ?? []) {
      if (!registered.has(dep)) {
        throw new UnknownDependencyError(task.id, dep);
      }
    }
  }

  checkCycles(registered);
}

function checkCycles(tasks: ReadonlyMap<string, TaskDefinition>): void {
  const visited = new Set<string>();
  const path = new Map<string, Iterator<string>>();

  for (const task of tasks.values()) {
    if (visited.has(task.id)) {
      continue;
    }

    const stack = [task.id];
    while (stack.length > 0) {
      const id = stack.at(-1)!;
      if (!path.has(id)) {
        path.set(id, (tasks.get(id)!.deps ?? []).values());
      }

      const next = path.get(id)!.next();
      if (next.done) {
        visited.add(id);
        path.delete(id);
        stack.pop();
      } else if (path.has(next.value)) {
        throw new CycleDetectedError([...stack.slice(stack.indexOf(next.value)), next.value]);
      } else if (!visited.has(next.value)) {
        stack.push(next.value);
      }
    }
  }
}

export function buildGraph(tasks: readonly TaskDefinition[]) {
  const remaining = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  const ready = new ReadyQueue();

  for (const { id } of tasks) {
    dependents.set(id, []);
  }
  for (const { id, deps } of tasks) {
    const unique = new Set(deps);
    remaining.set(id, unique.size);
    if (unique.size === 0) {
      ready.add(id);
    }
    for (const dep of unique) {
      dependents.get(dep)!.push(id);
    }
  }

  function release(id: string): void {
    for (const child of dependents.get(id)!) {
      const count = remaining.get(child)! - 1;
      remaining.set(child, count);
      if (count === 0) {
        ready.add(child);
      }
    }
  }

  return { dependents, ready, release };
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);
  const { ready, release } = buildGraph(tasks);
  const order: string[] = [];

  for (let id = ready.take(); id !== undefined; id = ready.take()) {
    order.push(id);
    release(id);
  }

  return order;
}
