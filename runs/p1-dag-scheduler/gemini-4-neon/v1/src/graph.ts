import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { RetryPolicy, TaskDefinition } from './types.ts';

export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export class StringMinHeap {
  private readonly items: string[] = [];

  get size(): number {
    return this.items.length;
  }

  push(value: string): void {
    this.items.push(value);
    this.siftUp(this.items.length - 1);
  }

  pop(): string | undefined {
    const items = this.items;
    if (items.length === 0) {
      return undefined;
    }
    const min = items[0];
    const last = items.pop()!;
    if (items.length > 0) {
      items[0] = last;
      this.siftDown(0);
    }
    return min;
  }

  clear(): void {
    this.items.length = 0;
  }

  private siftUp(index: number): void {
    const items = this.items;
    let current = index;
    while (current > 0) {
      const parent = (current - 1) >> 1;
      if (compareIds(items[current]!, items[parent]!) < 0) {
        const tmp = items[parent]!;
        items[parent] = items[current]!;
        items[current] = tmp;
        current = parent;
      } else {
        break;
      }
    }
  }

  private siftDown(index: number): void {
    const items = this.items;
    const len = items.length;
    let current = index;
    while (true) {
      const left = current * 2 + 1;
      const right = left + 1;
      let smallest = current;

      if (left < len && compareIds(items[left]!, items[smallest]!) < 0) {
        smallest = left;
      }
      if (right < len && compareIds(items[right]!, items[smallest]!) < 0) {
        smallest = right;
      }
      if (smallest !== current) {
        const tmp = items[current]!;
        items[current] = items[smallest]!;
        items[smallest] = tmp;
        current = smallest;
      } else {
        break;
      }
    }
  }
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
    throw new InvalidConfigError('retry', 'maxRetries must be a finite integer >= 0');
  }
  if (
    retry.delayMs !== undefined &&
    (typeof retry.delayMs !== 'number' || !Number.isFinite(retry.delayMs) || retry.delayMs < 0)
  ) {
    throw new InvalidConfigError('retry', 'delayMs must be a finite number >= 0');
  }
}

function deduplicateDeps(deps: readonly string[] | undefined): string[] {
  if (!deps || deps.length === 0) {
    return [];
  }
  return Array.from(new Set(deps));
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const taskIds = new Set<string>();
  const depsMap = new Map<string, string[]>();

  for (const task of tasks) {
    validateTaskId(task.id);
    if (taskIds.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    if (task.retry !== undefined) {
      validateRetryPolicy(task.retry);
    }
    taskIds.add(task.id);
    depsMap.set(task.id, deduplicateDeps(task.deps));
  }

  for (const task of tasks) {
    for (const depId of task.deps ?? []) {
      if (!taskIds.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
    }
  }

  const UNVISITED = 0;
  const VISITING = 1;
  const VISITED = 2;

  const state = new Map<string, number>();
  const stack: string[] = [];
  const stackIndex = new Map<string, number>();

  for (const task of tasks) {
    if ((state.get(task.id) ?? UNVISITED) !== UNVISITED) {
      continue;
    }

    state.set(task.id, VISITING);
    stackIndex.set(task.id, stack.length);
    stack.push(task.id);

    const frames: Array<{ id: string; nextIdx: number }> = [{ id: task.id, nextIdx: 0 }];

    while (frames.length > 0) {
      const top = frames[frames.length - 1]!;
      const deps = depsMap.get(top.id) ?? [];

      if (top.nextIdx < deps.length) {
        const depId = deps[top.nextIdx]!;
        top.nextIdx += 1;

        const depState = state.get(depId) ?? UNVISITED;
        if (depState === VISITING) {
          const startIdx = stackIndex.get(depId)!;
          throw new CycleDetectedError([...stack.slice(startIdx), depId]);
        }
        if (depState === UNVISITED) {
          state.set(depId, VISITING);
          stackIndex.set(depId, stack.length);
          stack.push(depId);
          frames.push({ id: depId, nextIdx: 0 });
        }
      } else {
        frames.pop();
        stack.pop();
        stackIndex.delete(top.id);
        state.set(top.id, VISITED);
      }
    }
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const task of tasks) {
    inDegree.set(task.id, 0);
    dependents.set(task.id, []);
  }

  for (const task of tasks) {
    const uniqueDeps = deduplicateDeps(task.deps);
    inDegree.set(task.id, uniqueDeps.length);
    for (const depId of uniqueDeps) {
      dependents.get(depId)!.push(task.id);
    }
  }

  const ready = new StringMinHeap();
  for (const [id, degree] of inDegree) {
    if (degree === 0) {
      ready.push(id);
    }
  }

  const sorted: string[] = [];
  while (ready.size > 0) {
    const id = ready.pop()!;
    sorted.push(id);

    for (const dependentId of dependents.get(id)!) {
      const nextDegree = inDegree.get(dependentId)! - 1;
      inDegree.set(dependentId, nextDegree);
      if (nextDegree === 0) {
        ready.push(dependentId);
      }
    }
  }

  return sorted;
}
