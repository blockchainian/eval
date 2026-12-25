import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { RetryPolicy, TaskDefinition } from './types.ts';

interface DfsFrame {
  readonly taskId: string;
  readonly deps: readonly string[];
  depIndex: number;
}

export function validateTaskId(id: string): void {
  if (typeof id !== 'string' || id.trim().length === 0) {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
}

export function validateRetryPolicy(retry: RetryPolicy | undefined): void {
  if (retry === undefined) {
    return;
  }

  if (
    typeof retry.maxRetries !== 'number' ||
    !Number.isInteger(retry.maxRetries) ||
    retry.maxRetries < 0
  ) {
    throw new InvalidConfigError(
      'retry',
      'maxRetries must be a finite integer >= 0',
    );
  }

  if (
    retry.delayMs !== undefined &&
    (typeof retry.delayMs !== 'number' ||
      !Number.isFinite(retry.delayMs) ||
      retry.delayMs < 0)
  ) {
    throw new InvalidConfigError(
      'retry',
      'delayMs must be a finite number >= 0',
    );
  }
}

export class StringMinHeap {
  private readonly entries: string[] = [];

  get size(): number {
    return this.entries.length;
  }

  push(value: string): void {
    this.entries.push(value);
    this.siftUp(this.entries.length - 1);
  }

  pop(): string | undefined {
    const smallest = this.entries[0];
    if (smallest === undefined) {
      return undefined;
    }

    const last = this.entries.pop();
    if (this.entries.length > 0 && last !== undefined) {
      this.entries[0] = last;
      this.siftDown(0);
    }

    return smallest;
  }

  clear(): void {
    this.entries.length = 0;
  }

  private siftUp(startIndex: number): void {
    let index = startIndex;

    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      const current = this.entries[index];
      const parent = this.entries[parentIndex];

      if (current === undefined || parent === undefined || !(current < parent)) {
        break;
      }

      this.entries[index] = parent;
      this.entries[parentIndex] = current;
      index = parentIndex;
    }
  }

  private siftDown(startIndex: number): void {
    let index = startIndex;
    const length = this.entries.length;

    while (true) {
      const leftIndex = index * 2 + 1;
      const rightIndex = leftIndex + 1;
      let smallestIndex = index;

      const left = this.entries[leftIndex];
      const currentSmallest = this.entries[smallestIndex];
      if (
        leftIndex < length &&
        left !== undefined &&
        currentSmallest !== undefined &&
        left < currentSmallest
      ) {
        smallestIndex = leftIndex;
      }

      const right = this.entries[rightIndex];
      const nextSmallest = this.entries[smallestIndex];
      if (
        rightIndex < length &&
        right !== undefined &&
        nextSmallest !== undefined &&
        right < nextSmallest
      ) {
        smallestIndex = rightIndex;
      }

      if (smallestIndex === index) {
        break;
      }

      const current = this.entries[index];
      const target = this.entries[smallestIndex];
      if (current === undefined || target === undefined) {
        break;
      }

      this.entries[index] = target;
      this.entries[smallestIndex] = current;
      index = smallestIndex;
    }
  }
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const tasksById = new Map<string, TaskDefinition>();

  for (const task of tasks) {
    validateTaskId(task.id);

    if (tasksById.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    validateRetryPolicy(task.retry);
    tasksById.set(task.id, task);
  }

  for (const task of tasks) {
    for (const depId of task.deps ?? []) {
      if (!tasksById.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
    }
  }

  detectCycle(tasks, tasksById);
}

function detectCycle(
  tasks: readonly TaskDefinition[],
  tasksById: ReadonlyMap<string, TaskDefinition>,
): void {
  const visitState = new Map<string, number>();
  const stackIndex = new Map<string, number>();
  const stack: DfsFrame[] = [];

  for (const task of tasks) {
    if (visitState.get(task.id) !== undefined) {
      continue;
    }

    visitState.set(task.id, 1);
    stackIndex.set(task.id, 0);
    stack.push({
      taskId: task.id,
      deps: task.deps ?? [],
      depIndex: 0,
    });

    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      if (frame === undefined) {
        break;
      }

      if (frame.depIndex >= frame.deps.length) {
        stack.pop();
        stackIndex.delete(frame.taskId);
        visitState.set(frame.taskId, 2);
        continue;
      }

      const depId = frame.deps[frame.depIndex];
      frame.depIndex += 1;
      if (depId === undefined) {
        continue;
      }

      const depState = visitState.get(depId);
      if (depState === 1) {
        const cycleStart = stackIndex.get(depId) ?? 0;
        const cycle: string[] = [];

        for (let i = cycleStart; i < stack.length; i += 1) {
          const stackFrame = stack[i];
          if (stackFrame !== undefined) {
            cycle.push(stackFrame.taskId);
          }
        }

        cycle.push(depId);
        throw new CycleDetectedError(cycle);
      }

      if (depState === undefined) {
        const depTask = tasksById.get(depId);
        visitState.set(depId, 1);
        stackIndex.set(depId, stack.length);
        stack.push({
          taskId: depId,
          deps: depTask?.deps ?? [],
          depIndex: 0,
        });
      }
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
    const uniqueDeps = new Set(task.deps ?? []);
    inDegree.set(task.id, uniqueDeps.size);

    for (const depId of uniqueDeps) {
      const dependentList = dependents.get(depId);
      if (dependentList !== undefined) {
        dependentList.push(task.id);
      }
    }
  }

  const readyHeap = new StringMinHeap();
  for (const [taskId, degree] of inDegree) {
    if (degree === 0) {
      readyHeap.push(taskId);
    }
  }

  const sortedOrder: string[] = [];
  while (readyHeap.size > 0) {
    const taskId = readyHeap.pop();
    if (taskId === undefined) {
      break;
    }

    sortedOrder.push(taskId);

    for (const dependentId of dependents.get(taskId) ?? []) {
      const remaining = (inDegree.get(dependentId) ?? 0) - 1;
      inDegree.set(dependentId, remaining);

      if (remaining === 0) {
        readyHeap.push(dependentId);
      }
    }
  }

  return sortedOrder;
}
