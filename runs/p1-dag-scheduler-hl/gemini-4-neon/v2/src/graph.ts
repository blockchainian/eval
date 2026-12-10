import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type {
  FailureMode,
  NormalizedRetryPolicy,
  NormalizedSchedulerOptions,
  SchedulerOptions,
  TaskDefinition,
} from './types.ts';

export interface CompiledTask {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly retry: NormalizedRetryPolicy;
  readonly run: TaskDefinition['run'];
}

export interface CompiledGraph {
  readonly tasksById: ReadonlyMap<string, CompiledTask>;
  readonly dependentsById: ReadonlyMap<string, readonly string[]>;
  readonly topologicalOrder: readonly string[];
}

export function compareTaskIds(left: string, right: string): number {
  if (left < right) {
    return -1;
  }

  if (left > right) {
    return 1;
  }

  return 0;
}

export function validateOptions(options: SchedulerOptions = {}): NormalizedSchedulerOptions {
  const concurrency = options.concurrency ?? Infinity;

  if (
    typeof concurrency !== 'number' ||
    Number.isNaN(concurrency) ||
    (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1))
  ) {
    throw new InvalidConfigError(
      'concurrency',
      'must be Infinity or a positive integer >= 1',
    );
  }

  const failureMode: FailureMode = options.failureMode ?? 'fail-fast';

  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigError(
      'failureMode',
      'must be "fail-fast" or "continue-on-error"',
    );
  }

  return {
    concurrency,
    failureMode,
    signal: options.signal,
  };
}

function normalizeRetryPolicy(task: TaskDefinition): NormalizedRetryPolicy {
  if (task.retry === undefined) {
    return { maxRetries: 0, delayMs: 0 };
  }

  if (typeof task.retry !== 'object' || task.retry === null) {
    throw new InvalidConfigError('retry', 'must be an object');
  }

  const { maxRetries, delayMs = 0 } = task.retry;

  if (
    typeof maxRetries !== 'number' ||
    !Number.isFinite(maxRetries) ||
    !Number.isInteger(maxRetries) ||
    maxRetries < 0
  ) {
    throw new InvalidConfigError(
      'retry.maxRetries',
      'must be a finite integer >= 0',
    );
  }

  if (typeof delayMs !== 'number' || !Number.isFinite(delayMs) || delayMs < 0) {
    throw new InvalidConfigError(
      'retry.delayMs',
      'must be a finite number >= 0',
    );
  }

  return { maxRetries, delayMs };
}

function detectCycle(
  tasksById: ReadonlyMap<string, CompiledTask>,
  remainingIds: readonly string[],
): string[] {
  const remainingSet = new Set(remainingIds);
  const sortedIds = [...remainingIds].sort(compareTaskIds);
  const state = new Map<string, 'visiting' | 'visited'>();
  const path: string[] = [];
  const pathIndex = new Map<string, number>();

  function visitNode(taskId: string): string[] | null {
    state.set(taskId, 'visiting');
    pathIndex.set(taskId, path.length);
    path.push(taskId);

    const task = tasksById.get(taskId);
    const deps = task ? [...task.dependencies].sort(compareTaskIds) : [];

    for (const depId of deps) {
      if (!remainingSet.has(depId)) {
        continue;
      }

      const depState = state.get(depId);

      if (depState === 'visiting') {
        const startIdx = pathIndex.get(depId) ?? 0;

        return [...path.slice(startIdx), depId];
      }

      if (depState === undefined) {
        const found = visitNode(depId);

        if (found !== null) {
          return found;
        }
      }
    }

    path.pop();
    pathIndex.delete(taskId);
    state.set(taskId, 'visited');

    return null;
  }

  for (const taskId of sortedIds) {
    if (state.get(taskId) !== undefined) {
      continue;
    }

    const cycle = visitNode(taskId);

    if (cycle !== null) {
      return cycle;
    }
  }

  return [];
}

export function compileGraph(tasks: readonly TaskDefinition[]): CompiledGraph {
  const tasksById = new Map<string, CompiledTask>();

  for (const task of tasks) {
    if (typeof task.id !== 'string' || task.id.trim().length === 0) {
      throw new InvalidConfigError('task.id', 'must be a non-empty, non-whitespace string');
    }

    if (typeof task.run !== 'function') {
      throw new InvalidConfigError('task.run', 'must be a function');
    }

    const retry = normalizeRetryPolicy(task);

    if (tasksById.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    const uniqueDependencies = Array.from(new Set(task.dependencies ?? []));

    tasksById.set(task.id, {
      id: task.id,
      dependencies: Object.freeze(uniqueDependencies),
      retry,
      run: task.run,
    });
  }

  const dependentsMap = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const taskId of tasksById.keys()) {
    dependentsMap.set(taskId, []);
    inDegree.set(taskId, 0);
  }

  for (const task of tasksById.values()) {
    for (const depId of task.dependencies) {
      if (!tasksById.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }

      const dependents = dependentsMap.get(depId);

      if (dependents !== undefined) {
        dependents.push(task.id);
      }
    }

    inDegree.set(task.id, task.dependencies.length);
  }

  const ready: string[] = [];

  for (const [taskId, degree] of inDegree.entries()) {
    if (degree === 0) {
      ready.push(taskId);
    }
  }

  ready.sort(compareTaskIds);

  const topologicalOrder: string[] = [];

  while (ready.length > 0) {
    const currentId = ready.shift()!;
    topologicalOrder.push(currentId);

    const dependents = dependentsMap.get(currentId) ?? [];

    for (const dependentId of dependents) {
      const nextDegree = (inDegree.get(dependentId) ?? 0) - 1;
      inDegree.set(dependentId, nextDegree);

      if (nextDegree === 0) {
        insertSorted(ready, dependentId);
      }
    }
  }

  if (topologicalOrder.length !== tasksById.size) {
    const processed = new Set(topologicalOrder);
    const remainingIds: string[] = [];

    for (const taskId of tasksById.keys()) {
      if (!processed.has(taskId)) {
        remainingIds.push(taskId);
      }
    }

    const cycle = detectCycle(tasksById, remainingIds);

    throw new CycleDetectedError(cycle);
  }

  const frozenDependents = new Map<string, readonly string[]>();

  for (const [taskId, dependents] of dependentsMap.entries()) {
    dependents.sort(compareTaskIds);
    frozenDependents.set(taskId, Object.freeze(dependents));
  }

  return {
    tasksById,
    dependentsById: frozenDependents,
    topologicalOrder: Object.freeze(topologicalOrder),
  };
}

export function insertSorted(sortedList: string[], value: string): void {
  let low = 0;
  let high = sortedList.length;

  while (low < high) {
    const mid = (low + high) >>> 1;
    const midValue = sortedList[mid]!;

    if (compareTaskIds(midValue, value) < 0) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  sortedList.splice(low, 0, value);
}

export function validateGraph(
  tasks: readonly TaskDefinition[],
  options?: SchedulerOptions,
): void {
  validateOptions(options);
  compileGraph(tasks);
}

export function computeTopologicalOrder(tasks: readonly TaskDefinition[]): string[] {
  const compiled = compileGraph(tasks);

  return [...compiled.topologicalOrder];
}
