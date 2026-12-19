import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { RetryPolicy, TaskDefinition } from './types.ts';

export function compareTaskIds(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

export function validateTaskId(id: string): void {
  if (typeof id !== 'string' || id.trim().length === 0) {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
}

export function validateRetryPolicy(retry: RetryPolicy): void {
  if (
    typeof retry.maxRetries !== 'number' ||
    !Number.isInteger(retry.maxRetries) ||
    retry.maxRetries < 0
  ) {
    throw new InvalidConfigError('retry', 'retry.maxRetries must be a finite integer >= 0');
  }

  if (
    retry.delayMs !== undefined &&
    (typeof retry.delayMs !== 'number' || !Number.isFinite(retry.delayMs) || retry.delayMs < 0)
  ) {
    throw new InvalidConfigError('retry', 'retry.delayMs must be a finite number >= 0');
  }
}

export function deduplicateDeps(deps: readonly string[] | undefined): readonly string[] {
  if (!deps || deps.length === 0) {
    return [];
  }

  const seen = new Set<string>();
  const unique: string[] = [];

  for (const depId of deps) {
    if (!seen.has(depId)) {
      seen.add(depId);
      unique.push(depId);
    }
  }

  return unique;
}

function findCycle(
  taskIds: readonly string[],
  depsByTask: ReadonlyMap<string, readonly string[]>
): string[] | null {
  const visitState = new Map<string, 0 | 1 | 2>();
  const path: string[] = [];
  const pathIndex = new Map<string, number>();

  for (const id of taskIds) {
    visitState.set(id, 0);
  }

  function visit(nodeId: string): string[] | null {
    visitState.set(nodeId, 1);
    pathIndex.set(nodeId, path.length);
    path.push(nodeId);

    const deps = depsByTask.get(nodeId) ?? [];
    for (const depId of deps) {
      const state = visitState.get(depId);
      if (state === 1) {
        const startIdx = pathIndex.get(depId) ?? 0;
        return [...path.slice(startIdx), depId];
      }

      if (state === 0) {
        const cycle = visit(depId);
        if (cycle !== null) {
          return cycle;
        }
      }
    }

    path.pop();
    pathIndex.delete(nodeId);
    visitState.set(nodeId, 2);
    return null;
  }

  for (const id of taskIds) {
    if (visitState.get(id) === 0) {
      const cycle = visit(id);
      if (cycle !== null) {
        return cycle;
      }
    }
  }

  return null;
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const taskIds: string[] = [];
  const registeredIds = new Set<string>();

  for (const task of tasks) {
    validateTaskId(task.id);

    if (registeredIds.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    if (task.retry !== undefined) {
      validateRetryPolicy(task.retry);
    }

    registeredIds.add(task.id);
    taskIds.push(task.id);
  }

  const depsByTask = new Map<string, readonly string[]>();

  for (const task of tasks) {
    const rawDeps = task.deps ?? [];
    for (const depId of rawDeps) {
      if (!registeredIds.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
    }
    depsByTask.set(task.id, deduplicateDeps(rawDeps));
  }

  const cycle = findCycle(taskIds, depsByTask);
  if (cycle !== null) {
    throw new CycleDetectedError(cycle);
  }
}

export class MinTaskHeap {
  private readonly items: string[] = [];

  get size(): number {
    return this.items.length;
  }

  push(id: string): void {
    this.items.push(id);
    this.siftUp(this.items.length - 1);
  }

  pop(): string | undefined {
    if (this.items.length === 0) {
      return undefined;
    }

    const top = this.items[0];
    const last = this.items.pop();

    if (this.items.length > 0 && last !== undefined) {
      this.items[0] = last;
      this.siftDown(0);
    }

    return top;
  }

  clear(): void {
    this.items.length = 0;
  }

  private siftUp(index: number): void {
    let current = index;

    while (current > 0) {
      const parent = Math.floor((current - 1) / 2);
      const currentVal = this.items[current]!;
      const parentVal = this.items[parent]!;

      if (compareTaskIds(currentVal, parentVal) >= 0) {
        break;
      }

      this.items[current] = parentVal;
      this.items[parent] = currentVal;
      current = parent;
    }
  }

  private siftDown(index: number): void {
    let current = index;
    const length = this.items.length;

    while (true) {
      const left = 2 * current + 1;
      const right = 2 * current + 2;
      let smallest = current;

      if (left < length && compareTaskIds(this.items[left]!, this.items[smallest]!) < 0) {
        smallest = left;
      }

      if (right < length && compareTaskIds(this.items[right]!, this.items[smallest]!) < 0) {
        smallest = right;
      }

      if (smallest === current) {
        break;
      }

      const temp = this.items[current]!;
      this.items[current] = this.items[smallest]!;
      this.items[smallest] = temp;
      current = smallest;
    }
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const dependents = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const task of tasks) {
    dependents.set(task.id, []);
    inDegree.set(task.id, 0);
  }

  for (const task of tasks) {
    const uniqueDeps = deduplicateDeps(task.deps);
    inDegree.set(task.id, uniqueDeps.length);

    for (const depId of uniqueDeps) {
      dependents.get(depId)!.push(task.id);
    }
  }

  const ready = new MinTaskHeap();
  for (const [id, degree] of inDegree) {
    if (degree === 0) {
      ready.push(id);
    }
  }

  const sorted: string[] = [];

  while (ready.size > 0) {
    const id = ready.pop()!;
    sorted.push(id);

    for (const dependentId of dependents.get(id) ?? []) {
      const nextDegree = (inDegree.get(dependentId) ?? 0) - 1;
      inDegree.set(dependentId, nextDegree);

      if (nextDegree === 0) {
        ready.push(dependentId);
      }
    }
  }

  return sorted;
}
