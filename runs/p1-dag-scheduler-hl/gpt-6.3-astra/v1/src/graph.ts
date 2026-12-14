import { ReadyQueue } from './ready-queue.ts';
import type { SchedulerOptions, Task } from './types.ts';
import { checkOptions, checkTask, ValidationError } from './validation.ts';

export { ValidationError };

type GraphTask = Task & { readonly dependencies: readonly string[] };

export interface Graph {
  tasks: Map<string, GraphTask>;
  dependents: Map<string, string[]>;
  remaining: Map<string, number>;
  ready: ReadyQueue;
}

function checkCycles(tasks: Map<string, GraphTask>): void {
  const visited = new Set<string>();
  const path = new Map<string, number>();

  for (const root of tasks.keys()) {
    if (visited.has(root)) {
      continue;
    }

    const stack = [{ id: root, next: 0 }];
    path.set(root, 0);
    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;
      const dependency = tasks.get(frame.id)!.dependencies[frame.next++];
      if (dependency === undefined) {
        visited.add(frame.id);
        path.delete(frame.id);
        stack.pop();
        continue;
      }

      const start = path.get(dependency);
      if (start !== undefined) {
        const cycle = stack.slice(start).map(({ id }) => id);
        cycle.push(dependency);
        throw new ValidationError('CYCLE', `Dependency cycle: ${cycle.join(' -> ')}`, { cycle });
      }

      if (!visited.has(dependency)) {
        path.set(dependency, stack.length);
        stack.push({ id: dependency, next: 0 });
      }
    }
  }
}

export function buildGraph(definitions: readonly Task[], options: SchedulerOptions = {}): Graph {
  checkOptions(options);
  const tasks = new Map<string, GraphTask>();
  const dependents = new Map<string, string[]>();
  const remaining = new Map<string, number>();
  const ready = new ReadyQueue();

  for (const task of definitions) {
    checkTask(task);
    const { id, run, retry } = task;
    if (tasks.has(id)) {
      throw new ValidationError('DUPLICATE_ID', `Duplicate task id "${id}"`, { taskId: id });
    }

    const dependencies = [...new Set(task.dependencies)];
    tasks.set(id, { id, run, retry: retry && { ...retry }, dependencies });
    dependents.set(id, []);
    remaining.set(id, dependencies.length);
    if (dependencies.length === 0) {
      ready.push(id);
    }
  }

  for (const { id, dependencies } of tasks.values()) {
    for (const dependencyId of dependencies) {
      const children = dependents.get(dependencyId);
      if (!children) {
        throw new ValidationError('UNKNOWN_DEPENDENCY',
          `Unknown dependency "${dependencyId}" on task "${id}"`, { taskId: id, dependencyId });
      }

      children.push(id);
    }
  }

  checkCycles(tasks);
  return { tasks, dependents, remaining, ready };
}

export function releaseDependents({ dependents, remaining, ready }: Graph, id: string): void {
  for (const child of dependents.get(id)!) {
    const count = remaining.get(child)! - 1;
    remaining.set(child, count);
    if (count === 0) {
      ready.push(child);
    }
  }
}

export function validate(tasks: readonly Task[], options?: SchedulerOptions): void {
  buildGraph(tasks, options);
}

export function topologicalOrder(tasks: readonly Task[], options?: SchedulerOptions): string[] {
  const graph = buildGraph(tasks, options);
  const order: string[] = [];

  for (let id = graph.ready.pop(); id !== undefined; id = graph.ready.pop()) {
    order.push(id);
    releaseDependents(graph, id);
  }

  return order;
}
