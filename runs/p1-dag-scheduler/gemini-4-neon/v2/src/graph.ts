import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { RetryPolicy, TaskDefinition } from './types.ts';

const UNVISITED = 0;
const VISITING = 1;
const VISITED = 2;

export function compareLex(a: string, b: string): number {
  if (a < b) {
    return -1;
  }

  if (a > b) {
    return 1;
  }

  return 0;
}

export class LexMinHeap {
  readonly #items: string[] = [];

  get size(): number {
    return this.#items.length;
  }

  push(value: string): void {
    this.#items.push(value);
    this.#siftUp(this.#items.length - 1);
  }

  pop(): string | undefined {
    if (this.#items.length === 0) {
      return undefined;
    }

    const min = this.#items[0];
    const last = this.#items.pop()!;

    if (this.#items.length > 0) {
      this.#items[0] = last;
      this.#siftDown(0);
    }

    return min;
  }

  clear(): void {
    this.#items.length = 0;
  }

  #siftUp(index: number): void {
    let current = index;

    while (current > 0) {
      const parent = (current - 1) >> 1;

      if (compareLex(this.#items[current]!, this.#items[parent]!) >= 0) {
        break;
      }

      const temp = this.#items[current]!;
      this.#items[current] = this.#items[parent]!;
      this.#items[parent] = temp;
      current = parent;
    }
  }

  #siftDown(index: number): void {
    let current = index;
    const length = this.#items.length;

    while (true) {
      const left = current * 2 + 1;
      const right = left + 1;
      let smallest = current;

      if (left < length && compareLex(this.#items[left]!, this.#items[smallest]!) < 0) {
        smallest = left;
      }

      if (right < length && compareLex(this.#items[right]!, this.#items[smallest]!) < 0) {
        smallest = right;
      }

      if (smallest === current) {
        break;
      }

      const temp = this.#items[current]!;
      this.#items[current] = this.#items[smallest]!;
      this.#items[smallest] = temp;
      current = smallest;
    }
  }
}

export function validateTaskId(id: string): void {
  if (typeof id !== 'string' || id.trim().length === 0) {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string.');
  }
}

export function validateRetryPolicy(retry: RetryPolicy | undefined): void {
  if (retry === undefined) {
    return;
  }

  if (typeof retry.maxRetries !== 'number' || !Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', 'retry.maxRetries must be a finite integer >= 0.');
  }

  if (
    retry.delayMs !== undefined &&
    (typeof retry.delayMs !== 'number' || !Number.isFinite(retry.delayMs) || retry.delayMs < 0)
  ) {
    throw new InvalidConfigError('retry', 'retry.delayMs must be a finite number >= 0.');
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const taskMap = new Map<string, TaskDefinition>();

  for (const task of tasks) {
    validateTaskId(task.id);

    if (taskMap.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    validateRetryPolicy(task.retry);
    taskMap.set(task.id, task);
  }

  for (const task of tasks) {
    for (const depId of task.deps ?? []) {
      if (!taskMap.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
    }
  }

  const state = new Map<string, number>();
  const stack: string[] = [];
  const stackIndex = new Map<string, number>();

  const visit = (id: string): void => {
    state.set(id, VISITING);
    stackIndex.set(id, stack.length);
    stack.push(id);

    const task = taskMap.get(id)!;

    for (const depId of task.deps ?? []) {
      const depState = state.get(depId) ?? UNVISITED;

      if (depState === VISITING) {
        const startIdx = stackIndex.get(depId)!;
        const cycle = [...stack.slice(startIdx), depId];
        throw new CycleDetectedError(cycle);
      }

      if (depState === UNVISITED) {
        visit(depId);
      }
    }

    stack.pop();
    stackIndex.delete(id);
    state.set(id, VISITED);
  };

  for (const task of tasks) {
    if ((state.get(task.id) ?? UNVISITED) === UNVISITED) {
      visit(task.id);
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
    const uniqueDeps = new Set(task.deps ?? []);
    inDegree.set(task.id, uniqueDeps.size);

    for (const depId of uniqueDeps) {
      dependents.get(depId)!.push(task.id);
    }
  }

  const ready = new LexMinHeap();

  for (const [id, degree] of inDegree) {
    if (degree === 0) {
      ready.push(id);
    }
  }

  const sorted: string[] = [];

  while (ready.size > 0) {
    const current = ready.pop()!;
    sorted.push(current);

    for (const dependentId of dependents.get(current)!) {
      const nextDegree = inDegree.get(dependentId)! - 1;
      inDegree.set(dependentId, nextDegree);

      if (nextDegree === 0) {
        ready.push(dependentId);
      }
    }
  }

  return sorted;
}
