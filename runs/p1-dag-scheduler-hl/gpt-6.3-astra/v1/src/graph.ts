import type { SchedulerOptions, Task } from './types.ts';

export class InvalidConfigurationError extends Error {
  readonly setting: string;

  constructor(setting: string, taskId?: string) {
    super(`Invalid ${setting}${taskId === undefined ? '' : ' for task ' + taskId}`);
    this.name = 'InvalidConfigurationError';
    this.setting = setting;
  }
}

export class DuplicateTaskError extends Error {
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID: ${taskId}`);
    this.name = 'DuplicateTaskError';
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends Error {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task ${taskId} has unknown dependency ${dependencyId}`);
    this.name = 'UnknownDependencyError';
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CycleError extends Error {
  readonly cycle: string[];

  constructor(cycle: string[]) {
    super(`Dependency cycle: ${cycle.join(' -> ')}`);
    this.name = 'CycleError';
    this.cycle = cycle;
  }
}

// Both validation and dispatch pick the smallest currently eligible ID.
class ReadyQueue {
  private readonly heap: string[] = [];

  push(id: string): void {
    let index = this.heap.length;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.heap[parent]! <= id) {
        break;
      }
      this.heap[index] = this.heap[parent]!;
      index = parent;
    }
    this.heap[index] = id;
  }

  pop(): string | undefined {
    const first = this.heap[0];
    const last = this.heap.pop();
    if (last === undefined || this.heap.length === 0) {
      return first;
    }

    let index = 0;
    while (2 * index + 1 < this.heap.length) {
      let child = 2 * index + 1;
      if (child + 1 < this.heap.length && this.heap[child + 1]! < this.heap[child]!) {
        child++;
      }
      if (last <= this.heap[child]!) {
        break;
      }
      this.heap[index] = this.heap[child]!;
      index = child;
    }
    this.heap[index] = last;
    return first;
  }
}

export interface Graph {
  tasks: Map<string, Task>;
  dependents: Map<string, string[]>;
  order: string[];
}

export class DependencyQueue {
  readonly remaining = new Map<string, number>();
  readonly #ready = new ReadyQueue();
  readonly #dependents: Map<string, string[]>;

  constructor(graph: Graph) {
    this.#dependents = graph.dependents;
    for (const task of graph.tasks.values()) {
      const count = task.deps?.length ?? 0;
      this.remaining.set(task.id, count);
      if (count === 0) {
        this.#ready.push(task.id);
      }
    }
  }

  take(): string | undefined {
    const id = this.#ready.pop();
    if (id !== undefined) {
      this.remaining.delete(id);
    }
    return id;
  }

  releaseDependents(id: string): void {
    for (const child of this.#dependents.get(id)!) {
      const previous = this.remaining.get(child);
      if (previous === undefined) {
        // Another dependency already caused this task to be skipped.
        continue;
      }
      const count = previous - 1;
      this.remaining.set(child, count);
      if (count === 0) {
        this.#ready.push(child);
      }
    }
  }
}

function snapshotTask({ id, deps, retry, run }: Task): Task {
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigurationError('id');
  }
  if (typeof run !== 'function') {
    throw new InvalidConfigurationError('run', id);
  }
  if (deps !== undefined && !Array.isArray(deps)) {
    throw new InvalidConfigurationError('deps', id);
  }

  const task = { id, deps: [...new Set(deps)], run };
  if (retry === undefined) {
    return task;
  }
  if (retry === null) {
    throw new InvalidConfigurationError('retry', id);
  }
  const { maxRetries, delayMs = 0 } = retry;
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigurationError('retry.maxRetries', id);
  }
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new InvalidConfigurationError('retry.delayMs', id);
  }
  return { ...task, retry: { maxRetries, delayMs } };
}

function findCycle(tasks: Map<string, Task>, remaining: Map<string, number>): string[] {
  // Once the queue drains, every remaining task has a remaining dependency.
  // Following one such edge per task must revisit an ID, even from a tail.
  const path: string[] = [];
  const positions = new Map<string, number>();
  let id = remaining.keys().next().value!;
  while (!positions.has(id)) {
    positions.set(id, path.length);
    path.push(id);
    id = tasks.get(id)!.deps!.find(dep => remaining.has(dep))!;
  }
  return path.slice(positions.get(id)).concat(id);
}

export function prepareGraph(definitions: readonly Task[], options: SchedulerOptions): Graph {
  const { concurrency = Infinity, failureMode = 'fail-fast' } = options;
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new InvalidConfigurationError('concurrency');
  }
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigurationError('failureMode');
  }

  const tasks = new Map<string, Task>();
  const dependents = new Map<string, string[]>();
  for (const definition of definitions) {
    const task = snapshotTask(definition);
    if (tasks.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    tasks.set(task.id, task);
    dependents.set(task.id, []);
  }

  for (const { id, deps = [] } of tasks.values()) {
    for (const dep of deps) {
      const children = dependents.get(dep);
      if (!children) {
        throw new UnknownDependencyError(id, dep);
      }
      children.push(id);
    }
  }

  const graph: Graph = { tasks, dependents, order: [] };
  const queue = new DependencyQueue(graph);
  for (let id = queue.take(); id !== undefined; id = queue.take()) {
    graph.order.push(id);
    queue.releaseDependents(id);
  }
  if (queue.remaining.size > 0) {
    throw new CycleError(findCycle(tasks, queue.remaining));
  }
  return graph;
}
