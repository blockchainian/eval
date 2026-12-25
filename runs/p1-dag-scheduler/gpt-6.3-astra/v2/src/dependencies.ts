import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function validateTask(task: TaskDefinition, registered: { has(id: string): boolean }): void {
  const { id, retry } = task;
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
  if (registered.has(id)) {
    throw new DuplicateTaskError(id);
  }
  if (retry === undefined) {
    return;
  }

  if (!Number.isInteger(retry?.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
  }
  const { delayMs } = retry;
  if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError('retry', 'delayMs must be a finite non-negative number');
  }
}

// A min-heap keeps newly ready tasks in contention with all earlier arrivals.
class ReadyIds {
  private readonly heap: string[] = [];

  add(id: string): void {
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

  take(): string | undefined {
    const first = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length === 0) {
      return first;
    }

    let index = 0;
    while (2 * index + 1 < this.heap.length) {
      let child = 2 * index + 1;
      const right = child + 1;
      if (right < this.heap.length && this.heap[right]! < this.heap[child]!) {
        child = right;
      }
      if (last! <= this.heap[child]!) {
        break;
      }
      this.heap[index] = this.heap[child]!;
      index = child;
    }
    this.heap[index] = last!;
    return first;
  }
}

interface ReadyQueue {
  readonly dependents: ReadonlyMap<string, readonly string[]>;
  take(): string | undefined;
  release(id: string): void;
}

export function createReadyQueue(tasks: readonly TaskDefinition[]): ReadyQueue {
  const ready = new ReadyIds();
  const remaining = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const { id } of tasks) {
    dependents.set(id, []);
  }
  for (const task of tasks) {
    const { id } = task;
    const deps = task.deps ?? [];
    if (deps.length === 0) {
      ready.add(id);
    }
    remaining.set(id, deps.length);
    for (const dependency of deps) {
      dependents.get(dependency)!.push(id);
    }
  }

  return {
    dependents,
    take: () => ready.take(),
    release(id) {
      for (const dependent of dependents.get(id)!) {
        const count = remaining.get(dependent)! - 1;
        remaining.set(dependent, count);
        if (count === 0) {
          ready.add(dependent);
        }
      }
    },
  };
}
