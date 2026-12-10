import { CycleDetectedError, DuplicateTaskError, InvalidConfigError, UnknownDependencyError } from './errors.ts';
import type { RetryPolicy, TaskDefinition } from './types.ts';

export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function checkTaskId(id: unknown): void {
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }
}

export function checkRetryPolicy(retry: RetryPolicy | undefined): void {
  if (retry === undefined) {
    return;
  }

  const { maxRetries, delayMs } = retry;
  if (typeof maxRetries !== 'number' || !Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigError('retry', 'retry.maxRetries must be a finite integer >= 0');
  }

  if (delayMs !== undefined && (typeof delayMs !== 'number' || !Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError('retry', 'retry.delayMs must be a finite number >= 0');
  }
}

export function insertSorted(sorted: string[], id: string): void {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (compareIds(sorted[mid] as string, id) < 0) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  sorted.splice(low, 0, id);
}

function findCycle(tasks: readonly TaskDefinition[]): string[] | undefined {
  const depsById = new Map(tasks.map((task) => [task.id, task.deps ?? []] as const));
  const state = new Map<string, 'visiting' | 'done'>();

  for (const root of tasks) {
    if (state.has(root.id)) {
      continue;
    }

    const stack: { id: string; next: number }[] = [{ id: root.id, next: 0 }];
    const path: string[] = [root.id];
    state.set(root.id, 'visiting');

    while (stack.length > 0) {
      const frame = stack[stack.length - 1] as { id: string; next: number };
      const deps = depsById.get(frame.id) ?? [];

      if (frame.next >= deps.length) {
        state.set(frame.id, 'done');
        stack.pop();
        path.pop();
        continue;
      }

      const depId = deps[frame.next] as string;
      frame.next += 1;

      const depState = state.get(depId);
      if (depState === 'visiting') {
        return [...path.slice(path.indexOf(depId)), depId];
      }

      if (depState === undefined) {
        state.set(depId, 'visiting');
        stack.push({ id: depId, next: 0 });
        path.push(depId);
      }
    }
  }

  return undefined;
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const ids = new Set<string>();
  for (const task of tasks) {
    checkTaskId(task.id);
    if (ids.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    ids.add(task.id);
    checkRetryPolicy(task.retry);
  }

  for (const task of tasks) {
    for (const depId of task.deps ?? []) {
      if (!ids.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
    }
  }

  const cycle = findCycle(tasks);
  if (cycle !== undefined) {
    throw new CycleDetectedError(cycle);
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const remaining = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const task of tasks) {
    const deps = new Set(task.deps ?? []);
    remaining.set(task.id, deps.size);
    for (const depId of deps) {
      const list = dependents.get(depId) ?? [];
      list.push(task.id);
      dependents.set(depId, list);
    }
  }

  const ready = tasks
    .filter((task) => remaining.get(task.id) === 0)
    .map((task) => task.id)
    .sort(compareIds);

  const order: string[] = [];
  while (ready.length > 0) {
    const id = ready.shift() as string;
    order.push(id);
    for (const dependentId of dependents.get(id) ?? []) {
      const count = (remaining.get(dependentId) as number) - 1;
      remaining.set(dependentId, count);
      if (count === 0) {
        insertSorted(ready, dependentId);
      }
    }
  }

  return order;
}
