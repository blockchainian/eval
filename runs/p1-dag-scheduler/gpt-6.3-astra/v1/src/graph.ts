import { indexDependencies } from './dependencies.ts';
import { CycleDetectedError, UnknownDependencyError } from './errors.ts';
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
  const finished = new Set<string>();
  const path = new Map<string, number>();
  const stack: { id: string; deps: Iterator<string> }[] = [];

  function enter(id: string): void {
    path.set(id, stack.length);
    stack.push({ id, deps: (tasks.get(id)!.deps ?? []).values() });
  }

  for (const id of tasks.keys()) {
    if (finished.has(id)) {
      continue;
    }

    enter(id);
    while (stack.length > 0) {
      const current = stack[stack.length - 1]!;
      const next = current.deps.next();
      if (next.done) {
        finished.add(current.id);
        path.delete(current.id);
        stack.pop();
        continue;
      }

      const start = path.get(next.value);
      if (start !== undefined) {
        const cycle = stack.slice(start).map(frame => frame.id);
        throw new CycleDetectedError([...cycle, next.value]);
      }
      if (!finished.has(next.value)) {
        enter(next.value);
      }
    }
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const { ready, releaseDependents } = indexDependencies(tasks);
  const order: string[] = [];
  while (ready.size > 0) {
    const id = ready.pop()!;
    order.push(id);

    releaseDependents(id);
  }

  return order;
}
