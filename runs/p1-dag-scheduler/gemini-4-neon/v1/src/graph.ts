import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { RetryPolicy, TaskDefinition } from './types.ts';

export function compareTaskIds(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

export function validateTaskId(taskId: unknown): void {
  if (typeof taskId !== 'string' || taskId.trim().length === 0) {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
}

export function validateRetryPolicy(retry: RetryPolicy | undefined): void {
  if (retry === undefined) {
    return;
  }

  if (typeof retry.maxRetries !== 'number' || !Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', 'maxRetries must be a finite integer >= 0');
  }

  if (retry.delayMs !== undefined) {
    if (typeof retry.delayMs !== 'number' || !Number.isFinite(retry.delayMs) || retry.delayMs < 0) {
      throw new InvalidConfigError('retry', 'delayMs must be a finite number >= 0');
    }
  }
}

export class MinTaskIdHeap {
  readonly #items: string[] = [];

  get size(): number {
    return this.#items.length;
  }

  push(taskId: string): void {
    this.#items.push(taskId);
    this.#siftUp(this.#items.length - 1);
  }

  pop(): string | undefined {
    if (this.#items.length === 0) {
      return undefined;
    }

    const smallest = this.#items[0];
    const last = this.#items.pop();

    if (this.#items.length > 0 && last !== undefined) {
      this.#items[0] = last;
      this.#siftDown(0);
    }

    return smallest;
  }

  clear(): void {
    this.#items.length = 0;
  }

  #siftUp(index: number): void {
    let currentIndex = index;

    while (currentIndex > 0) {
      const parentIndex = Math.floor((currentIndex - 1) / 2);
      const current = this.#items[currentIndex]!;
      const parent = this.#items[parentIndex]!;

      if (compareTaskIds(current, parent) >= 0) {
        break;
      }

      this.#items[currentIndex] = parent;
      this.#items[parentIndex] = current;
      currentIndex = parentIndex;
    }
  }

  #siftDown(index: number): void {
    let currentIndex = index;
    const length = this.#items.length;

    while (true) {
      const leftChildIndex = currentIndex * 2 + 1;
      const rightChildIndex = leftChildIndex + 1;
      let smallestIndex = currentIndex;

      if (
        leftChildIndex < length &&
        compareTaskIds(this.#items[leftChildIndex]!, this.#items[smallestIndex]!) < 0
      ) {
        smallestIndex = leftChildIndex;
      }

      if (
        rightChildIndex < length &&
        compareTaskIds(this.#items[rightChildIndex]!, this.#items[smallestIndex]!) < 0
      ) {
        smallestIndex = rightChildIndex;
      }

      if (smallestIndex === currentIndex) {
        break;
      }

      const current = this.#items[currentIndex]!;
      this.#items[currentIndex] = this.#items[smallestIndex]!;
      this.#items[smallestIndex] = current;
      currentIndex = smallestIndex;
    }
  }
}

interface TraversalFrame {
  readonly taskId: string;
  depIndex: number;
}

function assertAcyclic(
  taskIds: readonly string[],
  depsByTaskId: ReadonlyMap<string, readonly string[]>,
): void {
  const visitState = new Map<string, 1 | 2>();
  const activePath: string[] = [];
  const activePathIndex = new Map<string, number>();

  for (const startTaskId of taskIds) {
    if (visitState.has(startTaskId)) {
      continue;
    }

    const stack: TraversalFrame[] = [{ taskId: startTaskId, depIndex: 0 }];
    visitState.set(startTaskId, 1);
    activePathIndex.set(startTaskId, activePath.length);
    activePath.push(startTaskId);

    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;
      const deps = depsByTaskId.get(frame.taskId) ?? [];

      if (frame.depIndex < deps.length) {
        const depId = deps[frame.depIndex]!;
        frame.depIndex += 1;

        const depState = visitState.get(depId);

        if (depState === 1) {
          const cycleStartIndex = activePathIndex.get(depId)!;
          const cycle = [...activePath.slice(cycleStartIndex), depId];
          throw new CycleDetectedError(cycle);
        }

        if (depState === undefined) {
          visitState.set(depId, 1);
          activePathIndex.set(depId, activePath.length);
          activePath.push(depId);
          stack.push({ taskId: depId, depIndex: 0 });
        }
      } else {
        stack.pop();
        activePath.pop();
        activePathIndex.delete(frame.taskId);
        visitState.set(frame.taskId, 2);
      }
    }
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const registeredIds = new Set<string>();
  const taskIds: string[] = [];
  const depsByTaskId = new Map<string, readonly string[]>();

  // Validate task definitions and uniqueness before checking edges.
  for (const task of tasks) {
    validateTaskId(task.id);

    if (registeredIds.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    validateRetryPolicy(task.retry);

    registeredIds.add(task.id);
    taskIds.push(task.id);
  }

  // Validate that every declared dependency exists.
  for (const task of tasks) {
    const rawDeps = task.deps ?? [];
    const uniqueDeps: string[] = [];
    const seenDeps = new Set<string>();

    for (const depId of rawDeps) {
      if (!registeredIds.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }

      if (!seenDeps.has(depId)) {
        seenDeps.add(depId);
        uniqueDeps.push(depId);
      }
    }

    depsByTaskId.set(task.id, uniqueDeps);
  }

  assertAcyclic(taskIds, depsByTaskId);
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const inDegreeByTaskId = new Map<string, number>();
  const dependentsByTaskId = new Map<string, string[]>();

  for (const task of tasks) {
    inDegreeByTaskId.set(task.id, 0);
    dependentsByTaskId.set(task.id, []);
  }

  for (const task of tasks) {
    const uniqueDeps = new Set(task.deps ?? []);
    inDegreeByTaskId.set(task.id, uniqueDeps.size);

    for (const depId of uniqueDeps) {
      dependentsByTaskId.get(depId)!.push(task.id);
    }
  }

  const readyHeap = new MinTaskIdHeap();

  for (const [taskId, inDegree] of inDegreeByTaskId) {
    if (inDegree === 0) {
      readyHeap.push(taskId);
    }
  }

  const sortedOrder: string[] = [];

  while (readyHeap.size > 0) {
    const nextTaskId = readyHeap.pop()!;
    sortedOrder.push(nextTaskId);

    for (const dependentId of dependentsByTaskId.get(nextTaskId)!) {
      const updatedInDegree = inDegreeByTaskId.get(dependentId)! - 1;
      inDegreeByTaskId.set(dependentId, updatedInDegree);

      if (updatedInDegree === 0) {
        readyHeap.push(dependentId);
      }
    }
  }

  return sortedOrder;
}
