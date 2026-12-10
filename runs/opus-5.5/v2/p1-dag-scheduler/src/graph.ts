import { CycleDetectedError, DuplicateTaskError, InvalidConfigError, UnknownDependencyError } from './errors.ts';
import type { RetryPolicy, TaskDefinition } from './types.ts';

/** @internal Shared by `validateGraph` and `DagScheduler.addTask`. */
export function assertValidTaskId(id: unknown): void {
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigError('id', 'Task id must be a non-empty string');
  }
}

/** @internal Shared by `validateGraph` and `DagScheduler.addTask`. */
export function assertValidRetryPolicy(retry: RetryPolicy | undefined): void {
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

/** @internal Standard JS string ordering used for every deterministic tie-break. */
export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const ids = new Set<string>();
  for (const task of tasks) {
    assertValidTaskId(task.id);
    if (ids.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    ids.add(task.id);
    assertValidRetryPolicy(task.retry);
  }

  for (const task of tasks) {
    for (const depId of task.deps ?? []) {
      if (!ids.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
    }
  }

  assertAcyclic(tasks);
}

/** Iterative DFS so deep chains cannot overflow the call stack. */
function assertAcyclic(tasks: readonly TaskDefinition[]): void {
  const depsById = new Map(tasks.map((task) => [task.id, task.deps ?? []] as const));
  const finished = new Set<string>();
  const onPath = new Set<string>();

  for (const root of tasks) {
    if (finished.has(root.id)) {
      continue;
    }

    const stack: { id: string; next: number }[] = [{ id: root.id, next: 0 }];
    onPath.add(root.id);

    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;
      const deps = depsById.get(frame.id)!;

      if (frame.next >= deps.length) {
        stack.pop();
        onPath.delete(frame.id);
        finished.add(frame.id);
        continue;
      }

      const depId = deps[frame.next++]!;
      if (onPath.has(depId)) {
        const path = stack.map((f) => f.id);
        throw new CycleDetectedError([...path.slice(path.indexOf(depId)), depId]);
      }

      if (!finished.has(depId)) {
        stack.push({ id: depId, next: 0 });
        onPath.add(depId);
      }
    }
  }
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const task of tasks) {
    const deps = new Set(task.deps ?? []);
    inDegree.set(task.id, deps.size);
    for (const depId of deps) {
      const list = dependents.get(depId) ?? [];
      list.push(task.id);
      dependents.set(depId, list);
    }
  }

  const ready = tasks.filter((task) => inDegree.get(task.id) === 0).map((task) => task.id);
  const order: string[] = [];

  while (ready.length > 0) {
    ready.sort(compareIds);
    const id = ready.shift()!;
    order.push(id);

    for (const dependentId of dependents.get(id) ?? []) {
      const remaining = inDegree.get(dependentId)! - 1;
      inDegree.set(dependentId, remaining);
      if (remaining === 0) {
        ready.push(dependentId);
      }
    }
  }

  return order;
}
