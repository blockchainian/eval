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

export class MinStringHeap {
  private readonly items: string[] = [];

  get size(): number {
    return this.items.length;
  }

  push(value: string): void {
    this.items.push(value);
    this.siftUp(this.items.length - 1);
  }

  pop(): string | undefined {
    const count = this.items.length;
    if (count === 0) {
      return undefined;
    }

    const top = this.items[0]!;
    const last = this.items.pop()!;

    if (count > 1) {
      this.items[0] = last;
      this.siftDown(0);
    }

    return top;
  }

  private siftUp(index: number): void {
    let current = index;
    while (current > 0) {
      const parent = (current - 1) >> 1;
      if (compareTaskIds(this.items[current]!, this.items[parent]!) >= 0) {
        break;
      }

      const temp = this.items[current]!;
      this.items[current] = this.items[parent]!;
      this.items[parent] = temp;
      current = parent;
    }
  }

  private siftDown(index: number): void {
    const count = this.items.length;
    let current = index;

    while (true) {
      const left = current * 2 + 1;
      const right = left + 1;
      let smallest = current;

      if (left < count && compareTaskIds(this.items[left]!, this.items[smallest]!) < 0) {
        smallest = left;
      }
      if (right < count && compareTaskIds(this.items[right]!, this.items[smallest]!) < 0) {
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

export function validateTaskId(id: string): void {
  if (typeof id !== 'string' || id.trim().length === 0) {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }
}

export function validateRetryPolicy(retry: RetryPolicy): void {
  if (
    typeof retry.maxRetries !== 'number' ||
    !Number.isFinite(retry.maxRetries) ||
    !Number.isInteger(retry.maxRetries) ||
    retry.maxRetries < 0
  ) {
    throw new InvalidConfigError('retry', 'maxRetries must be a finite integer >= 0');
  }

  if (retry.delayMs !== undefined) {
    if (
      typeof retry.delayMs !== 'number' ||
      !Number.isFinite(retry.delayMs) ||
      retry.delayMs < 0
    ) {
      throw new InvalidConfigError('retry', 'delayMs must be a finite number >= 0');
    }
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

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const depsByTaskId = new Map<string, readonly string[]>();

  // Validate task definitions and collect unique task IDs in registration order.
  for (const task of tasks) {
    validateTaskId(task.id);

    if (depsByTaskId.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    if (task.retry !== undefined) {
      validateRetryPolicy(task.retry);
    }

    depsByTaskId.set(task.id, deduplicateDeps(task.deps));
  }

  // Validate that all declared dependencies exist.
  for (const task of tasks) {
    const deps = task.deps ?? [];
    for (const depId of deps) {
      if (!depsByTaskId.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
    }
  }

  // Iterative DFS cycle detection to avoid call-stack exhaustion on deep graphs.
  const visitState = new Map<string, 0 | 1 | 2>();
  const path: string[] = [];
  const pathIndex = new Map<string, number>();

  for (const task of tasks) {
    if ((visitState.get(task.id) ?? 0) !== 0) {
      continue;
    }

    const stack: Array<{ id: string; depIndex: number }> = [{ id: task.id, depIndex: 0 }];
    visitState.set(task.id, 1);
    pathIndex.set(task.id, path.length);
    path.push(task.id);

    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;
      const deps = depsByTaskId.get(frame.id)!;

      if (frame.depIndex < deps.length) {
        const depId = deps[frame.depIndex]!;
        frame.depIndex += 1;
        const depState = visitState.get(depId) ?? 0;

        if (depState === 1) {
          const cycleStart = pathIndex.get(depId)!;
          const cycle = [...path.slice(cycleStart), depId];
          throw new CycleDetectedError(cycle);
        }

        if (depState === 0) {
          visitState.set(depId, 1);
          pathIndex.set(depId, path.length);
          path.push(depId);
          stack.push({ id: depId, depIndex: 0 });
        }
      } else {
        stack.pop();
        path.pop();
        pathIndex.delete(frame.id);
        visitState.set(frame.id, 2);
      }
    }
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const task of tasks) {
    const uniqueDeps = deduplicateDeps(task.deps);
    inDegree.set(task.id, uniqueDeps.length);
    dependents.set(task.id, []);
  }

  for (const task of tasks) {
    const uniqueDeps = deduplicateDeps(task.deps);
    for (const depId of uniqueDeps) {
      dependents.get(depId)!.push(task.id);
    }
  }

  const readyQueue = new MinStringHeap();
  for (const [taskId, degree] of inDegree) {
    if (degree === 0) {
      readyQueue.push(taskId);
    }
  }

  const sorted: string[] = [];
  while (readyQueue.size > 0) {
    const currentId = readyQueue.pop()!;
    sorted.push(currentId);

    for (const dependentId of dependents.get(currentId)!) {
      const nextDegree = inDegree.get(dependentId)! - 1;
      inDegree.set(dependentId, nextDegree);
      if (nextDegree === 0) {
        readyQueue.push(dependentId);
      }
    }
  }

  return sorted;
}
