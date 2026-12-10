import { ReadyQueue } from './ready-queue.ts';
import type { FailureMode, RetryPolicy, SchedulerOptions, Task } from './types.ts';
import { ValidationError } from './validation-error.ts';

export interface GraphTask {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly dependents: string[];
  readonly retry: Required<RetryPolicy>;
  readonly run: Task['run'];
}

export interface Graph {
  readonly tasks: ReadonlyMap<string, GraphTask>;
  readonly order: string[];
  readonly concurrency: number;
  readonly failureMode: FailureMode;
}

function validateRetry(task: Task): Required<RetryPolicy> {
  if (task.retry === undefined) {
    return { maxRetries: 0, delayMs: 0 };
  }
  if (task.retry === null || typeof task.retry !== 'object') {
    throw new ValidationError({ code: 'invalid-configuration', setting: 'retry', taskId: task.id });
  }

  const { maxRetries, delayMs = 0 } = task.retry;
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new ValidationError({ code: 'invalid-configuration', setting: 'retry.maxRetries', taskId: task.id });
  }
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new ValidationError({ code: 'invalid-configuration', setting: 'retry.delayMs', taskId: task.id });
  }

  return { maxRetries, delayMs };
}

function findCycle(tasks: ReadonlyMap<string, GraphTask>, remaining: ReadonlyMap<string, number>): string[] {
  const visited = new Set<string>();
  const positions = new Map<string, number>();
  const stack: { id: string; dependencies: Iterator<string> }[] = [];

  for (const root of [...tasks.keys()].sort()) {
    if (remaining.get(root) === 0 || visited.has(root)) {
      continue;
    }

    positions.set(root, 0);
    stack.push({ id: root, dependencies: tasks.get(root)!.dependencies.values() });

    while (stack.length > 0) {
      const current = stack[stack.length - 1]!;
      const next = current.dependencies.next();
      if (next.done) {
        visited.add(current.id);
        positions.delete(current.id);
        stack.pop();
        continue;
      }

      const dependency = next.value;
      const position = positions.get(dependency);
      if (position !== undefined) {
        return [...stack.slice(position).map(({ id }) => id), dependency];
      }
      if (remaining.get(dependency) !== 0 && !visited.has(dependency)) {
        positions.set(dependency, stack.length);
        stack.push({ id: dependency, dependencies: tasks.get(dependency)!.dependencies.values() });
      }
    }
  }

  throw new Error('Expected a cycle in the unresolved graph');
}

function sortTopologically(tasks: ReadonlyMap<string, GraphTask>): string[] {
  const ready = new ReadyQueue();
  const remaining = new Map<string, number>();
  const order: string[] = [];

  for (const task of tasks.values()) {
    remaining.set(task.id, task.dependencies.length);
    if (task.dependencies.length === 0) {
      ready.push(task.id);
    }
  }

  for (let id = ready.pop(); id !== undefined; id = ready.pop()) {
    order.push(id);
    for (const dependent of tasks.get(id)!.dependents) {
      const count = remaining.get(dependent)! - 1;
      remaining.set(dependent, count);
      if (count === 0) {
        ready.push(dependent);
      }
    }
  }

  if (order.length !== tasks.size) {
    throw new ValidationError({ code: 'dependency-cycle', cycle: findCycle(tasks, remaining) });
  }

  return order;
}

export function validateGraph(definitions: readonly Task[], options: SchedulerOptions): Graph {
  const { concurrency = Infinity, failureMode = 'fail-fast' } = options;
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new ValidationError({ code: 'invalid-configuration', setting: 'concurrency' });
  }
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new ValidationError({ code: 'invalid-configuration', setting: 'failureMode' });
  }

  const tasks = new Map<string, GraphTask>();
  for (const task of definitions) {
    if (typeof task.id !== 'string' || task.id.trim() === '') {
      throw new ValidationError({ code: 'invalid-configuration', setting: 'task ID', taskId: task.id });
    }
    if (tasks.has(task.id)) {
      throw new ValidationError({ code: 'duplicate-task', taskId: task.id });
    }
    if (typeof task.run !== 'function') {
      throw new ValidationError({ code: 'invalid-configuration', setting: 'run', taskId: task.id });
    }

    tasks.set(task.id, {
      id: task.id,
      dependencies: [...new Set(task.dependencies)].sort(),
      dependents: [],
      retry: validateRetry(task),
      run: task.run,
    });
  }

  for (const task of tasks.values()) {
    for (const dependencyId of task.dependencies) {
      const dependency = tasks.get(dependencyId);
      if (dependency === undefined) {
        throw new ValidationError({ code: 'unknown-dependency', taskId: task.id, dependencyId });
      }
      dependency.dependents.push(task.id);
    }
  }

  return { tasks, order: sortTopologically(tasks), concurrency, failureMode };
}
