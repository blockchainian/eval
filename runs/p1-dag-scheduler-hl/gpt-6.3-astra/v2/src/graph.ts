import type { SchedulerOptions, Task } from './types.ts';

export class ValidationError extends Error {
  override name = 'ValidationError';
  readonly cycle?: string[];

  constructor(message: string, cycle?: string[]) {
    super(message);
    this.cycle = cycle;
  }
}

function checkOptions({ concurrency = Infinity, failureMode = 'fail-fast' }: SchedulerOptions) {
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new ValidationError('Invalid concurrency: expected a positive integer or Infinity');
  }
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new ValidationError('Invalid failureMode: expected fail-fast or continue-on-error');
  }
}

function checkTask({ id, retry, dependencies, run }: Task) {
  if (typeof id !== 'string' || !id.trim()) {
    throw new ValidationError('Invalid task ID: expected a non-blank string');
  }
  if (typeof run !== 'function') {
    throw new ValidationError(`Invalid run function for task "${id}"`);
  }
  if (dependencies !== undefined && !Array.isArray(dependencies)) {
    throw new ValidationError(`Invalid dependencies for task "${id}"`);
  }

  if (retry !== undefined) {
    if (!Number.isInteger(retry?.maxRetries) || retry.maxRetries < 0) {
      throw new ValidationError(`Invalid retry.maxRetries for task "${id}": expected a non-negative integer`);
    }
    const { delayMs = 0 } = retry;
    if (!Number.isFinite(delayMs) || delayMs < 0) {
      throw new ValidationError(`Invalid retry.delayMs for task "${id}": expected a non-negative finite number`);
    }
  }
}

function enqueue(ready: string[], id: string): void {
  // Keep the smallest ID at the end for constant-time removal.
  let low = 0;
  let high = ready.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (ready[mid]! > id) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  ready.splice(low, 0, id);
}

export function releaseDependents(
  id: string,
  dependents: Map<string, string[]>,
  remaining: Map<string, number>,
  ready: string[],
): void {
  for (const child of dependents.get(id)!) {
    const count = remaining.get(child)! - 1;
    remaining.set(child, count);
    if (count === 0) {
      enqueue(ready, child);
    }
  }
}

function findCycle(tasks: Map<string, Task>, pending: Map<string, number>): string[] {
  // Every node left after topological sorting has at least one pending dependency.
  const path: string[] = [];
  const positions = new Map<string, number>();
  let id = pending.keys().next().value!;
  while (!positions.has(id)) {
    positions.set(id, path.length);
    path.push(id);
    id = tasks.get(id)!.dependencies!.find(dep => pending.has(dep))!;
  }
  return [...path.slice(positions.get(id)), id];
}

export function prepareGraph(definitions: readonly Task[], options: SchedulerOptions = {}) {
  checkOptions(options);
  const tasks = new Map<string, Task>();
  const dependents = new Map<string, string[]>();
  const remaining = new Map<string, number>();
  for (const task of definitions) {
    checkTask(task);
    if (tasks.has(task.id)) {
      throw new ValidationError(`Duplicate task ID "${task.id}"`);
    }

    const dependencies = [...new Set(task.dependencies)];
    tasks.set(task.id, { id: task.id, dependencies, retry: task.retry, run: task.run });
    dependents.set(task.id, []);
    remaining.set(task.id, dependencies.length);
  }

  const ready: string[] = [];
  for (const { id, dependencies } of tasks.values()) {
    if (!dependencies?.length) {
      ready.push(id);
      continue;
    }
    for (const dep of dependencies) {
      const children = dependents.get(dep);
      if (!children) {
        throw new ValidationError(`Unknown dependency "${dep}" for task "${id}"`);
      }
      children.push(id);
    }
  }

  ready.sort().reverse();
  const order = sortTasks(tasks, dependents, new Map(remaining), ready.slice());
  return { tasks, dependents, remaining, ready, order };
}

function sortTasks(
  tasks: Map<string, Task>,
  dependents: Map<string, string[]>,
  pending: Map<string, number>,
  ready: string[],
): string[] {
  const order: string[] = [];
  while (ready.length) {
    const id = ready.pop()!;
    order.push(id);
    pending.delete(id);
    releaseDependents(id, dependents, pending, ready);
  }

  if (pending.size) {
    const cycle = findCycle(tasks, pending);
    throw new ValidationError(`Dependency cycle: ${cycle.join(' -> ')}`, cycle);
  }
  return order;
}

export function validate(tasks: readonly Task[], options?: SchedulerOptions): void {
  prepareGraph(tasks, options);
}

export function topologicalOrder(tasks: readonly Task[]): string[] {
  return prepareGraph(tasks).order;
}
