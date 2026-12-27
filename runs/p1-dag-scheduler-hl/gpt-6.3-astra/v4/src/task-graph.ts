import {
  DependencyCycleError,
  DuplicateTaskError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from './errors.ts';
import type { SchedulerOptions, Task } from './types.ts';

type GraphTask = Task & { readonly dependencies: readonly string[] };

export interface TaskGraph {
  tasksById: Map<string, GraphTask>;
  dependentsById: Map<string, string[]>;
  order: string[];
}

export function buildTaskGraph(tasks: readonly Task[], options: SchedulerOptions): TaskGraph {
  validateSchedulerOptions(options);
  const tasksById = new Map<string, GraphTask>();
  const dependentsById = new Map<string, string[]>();

  for (const task of tasks) {
    const snapshot = snapshotTask(task);
    if (tasksById.has(snapshot.id)) {
      throw new DuplicateTaskError(snapshot.id);
    }
    tasksById.set(snapshot.id, snapshot);
    dependentsById.set(snapshot.id, []);
  }

  const remainingCounts = new Map<string, number>();
  const readyQueue = new ReadyQueue();
  for (const { id, dependencies } of tasksById.values()) {
    for (const dependencyId of dependencies) {
      const dependents = dependentsById.get(dependencyId);
      if (!dependents) {
        throw new UnknownDependencyError(id, dependencyId);
      }
      dependents.push(id);
    }
    remainingCounts.set(id, dependencies.length);
    if (dependencies.length === 0) {
      readyQueue.pushTask(id);
    }
  }

  const order: string[] = [];
  while (remainingCounts.size > 0) {
    const id = readyQueue.popTask();
    if (id === undefined) {
      throw new DependencyCycleError(findDependencyCycle(tasksById, remainingCounts));
    }

    order.push(id);
    remainingCounts.delete(id);
    for (const dependentId of dependentsById.get(id)!) {
      const count = remainingCounts.get(dependentId)! - 1;
      remainingCounts.set(dependentId, count);
      if (count === 0) {
        readyQueue.pushTask(dependentId);
      }
    }
  }
  return { tasksById, dependentsById, order };
}

// A min-heap keeps both topological ordering and dispatch in JS string order.
export class ReadyQueue {
  private readonly taskIds: string[] = [];

  pushTask(id: string): void {
    const heap = this.taskIds;
    let index = heap.length;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (heap[parent]! <= id) {
        break;
      }
      heap[index] = heap[parent]!;
      index = parent;
    }
    heap[index] = id;
  }

  popTask(): string | undefined {
    const heap = this.taskIds;
    const firstId = heap[0];
    const lastId = heap.pop();
    if (lastId === undefined || heap.length === 0) {
      return firstId;
    }

    let index = 0;
    while (2 * index + 1 < heap.length) {
      const left = 2 * index + 1;
      const right = left + 1;
      const child = right < heap.length && heap[right]! < heap[left]! ? right : left;
      if (heap[child]! >= lastId) {
        break;
      }
      heap[index] = heap[child]!;
      index = child;
    }
    heap[index] = lastId;
    return firstId;
  }
}

function validateSchedulerOptions({ concurrency = Infinity, failureMode = 'fail-fast' }: SchedulerOptions): void {
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new InvalidConfigurationError('concurrency');
  }
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigurationError('failureMode');
  }
}

function snapshotTask({ id, dependencies = [], retry, run }: Task): GraphTask {
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigurationError('id');
  }
  if (!Array.isArray(dependencies) || dependencies.some(dep => typeof dep !== 'string')) {
    throw new InvalidConfigurationError('dependencies', id);
  }
  if (typeof run !== 'function') {
    throw new InvalidConfigurationError('run', id);
  }

  const task = { id, dependencies: [...new Set(dependencies)], run };
  if (retry === undefined) {
    return task;
  }
  if (typeof retry !== 'object' || retry === null) {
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

function findDependencyCycle(
  tasksById: Map<string, GraphTask>,
  remainingCounts: Map<string, number>,
): string[] {
  // Every blocked task still has a blocked dependency. Follow one until it repeats.
  const path: string[] = [];
  const indexById = new Map<string, number>();
  let id = remainingCounts.keys().next().value!;
  while (!indexById.has(id)) {
    indexById.set(id, path.length);
    path.push(id);
    id = tasksById.get(id)!.dependencies.find(dep => remainingCounts.has(dep))!;
  }
  path.push(id);
  return path.slice(indexById.get(id));
}
