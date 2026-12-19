import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function validateTask(
  task: TaskDefinition,
  registered: ReadonlyMap<string, TaskDefinition>,
): void {
  const { id, retry } = task;
  if (typeof id !== 'string' || !id.trim()) {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
  if (registered.has(id)) {
    throw new DuplicateTaskError(id);
  }

  if (retry !== undefined) {
    if (!Number.isInteger(retry?.maxRetries) || retry.maxRetries < 0) {
      throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
    }
    const { delayMs } = retry;
    if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
      throw new InvalidConfigError('retry', 'delayMs must be a finite non-negative number');
    }
  }
}

export function buildGraph(tasks: readonly TaskDefinition[]) {
  const remaining = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const { id } of tasks) {
    dependents.set(id, []);
  }

  for (const { id, deps } of tasks) {
    const unique = new Set(deps);
    remaining.set(id, unique.size);
    for (const dep of unique) {
      dependents.get(dep)!.push(id);
    }
  }

  const ready = createReadyQueue(remaining);
  function releaseDependents(id: string) {
    for (const child of dependents.get(id)!) {
      const count = remaining.get(child)! - 1;
      remaining.set(child, count);
      if (count === 0) {
        ready.add(child);
      }
    }
  }

  return { ready, dependents, releaseDependents };
}

function createReadyQueue(remaining: ReadonlyMap<string, number>) {
  const ids: string[] = [];
  for (const [id, count] of remaining) {
    if (count === 0) {
      ids.push(id);
    }
  }
  // Keep the smallest ID at the end for constant-time dispatch.
  ids.sort().reverse();

  return {
    get size() {
      return ids.length;
    },
    pop() {
      return ids.pop();
    },
    add(id: string) {
      let low = 0;
      let high = ids.length;
      while (low < high) {
        const mid = Math.floor((low + high) / 2);
        if (ids[mid]! > id) {
          low = mid + 1;
        } else {
          high = mid;
        }
      }
      ids.splice(low, 0, id);
    },
  };
}
