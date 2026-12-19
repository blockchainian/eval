import {
  CycleError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type {
  FailureMode,
  RunOptions,
  SchedulerOptions,
  TaskDefinition,
  TaskFunction,
} from './types.ts';

export interface NormalizedTask {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly retry: {
    readonly maxRetries: number;
    readonly delayMs: number;
  };
  readonly run: TaskFunction<unknown>;
}

export interface NormalizedOptions {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly signal?: AbortSignal;
}

export interface ValidatedGraph {
  readonly tasks: ReadonlyMap<string, NormalizedTask>;
  readonly dependents: ReadonlyMap<string, readonly string[]>;
  readonly topologicalOrder: readonly string[];
  readonly options: NormalizedOptions;
}

export function compareTaskIds(a: string, b: string): number {
  if (a < b) {
    return -1;
  }

  if (a > b) {
    return 1;
  }

  return 0;
}

export function validateRunOptions(options?: RunOptions): void {
  if (options === undefined) {
    return;
  }

  if (options.signal !== undefined && !(options.signal instanceof AbortSignal)) {
    throw new InvalidConfigError('signal', 'must be an AbortSignal');
  }
}

function normalizeOptions(options?: SchedulerOptions): NormalizedOptions {
  const concurrency = options?.concurrency ?? Infinity;
  const isValidConcurrency =
    typeof concurrency === 'number' &&
    (concurrency === Infinity || (Number.isInteger(concurrency) && concurrency >= 1));

  if (!isValidConcurrency) {
    throw new InvalidConfigError(
      'concurrency',
      'must be Infinity or a finite integer >= 1',
    );
  }

  const failureMode = options?.failureMode ?? 'fail-fast';

  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigError(
      'failureMode',
      'must be "fail-fast" or "continue-on-error"',
    );
  }

  const signal = options?.signal;

  if (signal !== undefined && !(signal instanceof AbortSignal)) {
    throw new InvalidConfigError('signal', 'must be an AbortSignal');
  }

  if (signal !== undefined) {
    return Object.freeze({ concurrency, failureMode, signal });
  }

  return Object.freeze({ concurrency, failureMode });
}

function normalizeRetry(retry: unknown): {
  readonly maxRetries: number;
  readonly delayMs: number;
} {
  if (retry === undefined) {
    return Object.freeze({ maxRetries: 0, delayMs: 0 });
  }

  if (retry === null || typeof retry !== 'object') {
    throw new InvalidConfigError('retry', 'must be a non-null object');
  }

  const record = retry as { maxRetries?: unknown; delayMs?: unknown };
  const { maxRetries, delayMs } = record;

  if (typeof maxRetries !== 'number' || !Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigError('retry.maxRetries', 'must be a finite integer >= 0');
  }

  const resolvedDelay = delayMs ?? 0;

  if (
    delayMs !== undefined &&
    (typeof delayMs !== 'number' || !Number.isFinite(delayMs) || delayMs < 0)
  ) {
    throw new InvalidConfigError('retry.delayMs', 'must be a finite number >= 0');
  }

  return Object.freeze({
    maxRetries,
    delayMs: resolvedDelay as number,
  });
}

function normalizeDependencies(dependencies: unknown): readonly string[] {
  if (dependencies === undefined) {
    return Object.freeze([]);
  }

  if (!Array.isArray(dependencies)) {
    throw new InvalidConfigError('task.dependencies', 'must be an array');
  }

  const unique = new Set<string>();

  for (const depId of dependencies) {
    if (typeof depId !== 'string') {
      throw new InvalidConfigError('task.dependencies', 'each dependency must be a string');
    }

    unique.add(depId);
  }

  return Object.freeze([...unique].sort(compareTaskIds));
}

function normalizeTasks(
  tasks: readonly TaskDefinition<unknown>[],
): Map<string, NormalizedTask> {
  if (!Array.isArray(tasks)) {
    throw new InvalidConfigError('tasks', 'must be an array');
  }

  const taskMap = new Map<string, NormalizedTask>();

  for (const rawTask of tasks) {
    if (rawTask === null || typeof rawTask !== 'object') {
      throw new InvalidConfigError('task', 'each task must be a non-null object');
    }

    const record = rawTask as unknown as {
      id?: unknown;
      run?: unknown;
      retry?: unknown;
      dependencies?: unknown;
    };

    if (typeof record.id !== 'string' || record.id.trim().length === 0) {
      throw new InvalidConfigError(
        'task.id',
        'must be a non-empty, non-whitespace string',
      );
    }

    if (taskMap.has(record.id)) {
      throw new DuplicateTaskError(record.id);
    }

    if (typeof record.run !== 'function') {
      throw new InvalidConfigError('task.run', 'must be a function');
    }

    const normalized: NormalizedTask = Object.freeze({
      id: record.id,
      dependencies: normalizeDependencies(record.dependencies),
      retry: normalizeRetry(record.retry),
      run: record.run as TaskFunction<unknown>,
    });

    taskMap.set(normalized.id, normalized);
  }

  return taskMap;
}

function buildDependentsMap(
  taskMap: ReadonlyMap<string, NormalizedTask>,
): Map<string, readonly string[]> {
  const mutableDependents = new Map<string, string[]>();

  for (const taskId of taskMap.keys()) {
    mutableDependents.set(taskId, []);
  }

  for (const task of taskMap.values()) {
    for (const depId of task.dependencies) {
      const list = mutableDependents.get(depId);

      if (list === undefined) {
        throw new UnknownDependencyError(task.id, depId);
      }

      list.push(task.id);
    }
  }

  const dependents = new Map<string, readonly string[]>();

  for (const [taskId, list] of mutableDependents) {
    list.sort(compareTaskIds);
    dependents.set(taskId, Object.freeze(list));
  }

  return dependents;
}

function insertSortedDescending(queue: string[], taskId: string): void {
  let low = 0;
  let high = queue.length;

  while (low < high) {
    const mid = (low + high) >>> 1;
    const midValue = queue[mid];

    if (midValue !== undefined && compareTaskIds(midValue, taskId) > 0) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  queue.splice(low, 0, taskId);
}

function findDeterministicCycle(
  taskMap: ReadonlyMap<string, NormalizedTask>,
): string[] {
  const sortedIds = [...taskMap.keys()].sort(compareTaskIds);
  const state = new Map<string, 'visiting' | 'visited'>();
  const path: string[] = [];
  const pathIndex = new Map<string, number>();

  const dfs = (taskId: string): string[] | null => {
    state.set(taskId, 'visiting');
    pathIndex.set(taskId, path.length);
    path.push(taskId);

    const task = taskMap.get(taskId);

    if (task !== undefined) {
      for (const depId of task.dependencies) {
        const depState = state.get(depId);

        if (depState === 'visiting') {
          const startIndex = pathIndex.get(depId);

          if (startIndex !== undefined) {
            return [...path.slice(startIndex), depId];
          }
        } else if (depState === undefined) {
          const cycle = dfs(depId);

          if (cycle !== null) {
            return cycle;
          }
        }
      }
    }

    path.pop();
    pathIndex.delete(taskId);
    state.set(taskId, 'visited');

    return null;
  };

  for (const taskId of sortedIds) {
    if (state.get(taskId) === undefined) {
      const cycle = dfs(taskId);

      if (cycle !== null) {
        return cycle;
      }
    }
  }

  return [];
}

function computeTopologicalOrder(
  taskMap: ReadonlyMap<string, NormalizedTask>,
  dependents: ReadonlyMap<string, readonly string[]>,
): readonly string[] {
  const inDegree = new Map<string, number>();
  const readyDescending: string[] = [];

  for (const task of taskMap.values()) {
    const degree = task.dependencies.length;
    inDegree.set(task.id, degree);

    if (degree === 0) {
      insertSortedDescending(readyDescending, task.id);
    }
  }

  const order: string[] = [];

  while (readyDescending.length > 0) {
    const current = readyDescending.pop();

    if (current === undefined) {
      break;
    }

    order.push(current);

    const dependentIds = dependents.get(current);

    if (dependentIds === undefined) {
      continue;
    }

    for (const depId of dependentIds) {
      const nextDegree = (inDegree.get(depId) ?? 0) - 1;
      inDegree.set(depId, nextDegree);

      if (nextDegree === 0) {
        insertSortedDescending(readyDescending, depId);
      }
    }
  }

  if (order.length < taskMap.size) {
    throw new CycleError(findDeterministicCycle(taskMap));
  }

  return Object.freeze(order);
}

export function buildValidatedGraph(
  tasks: readonly TaskDefinition<unknown>[],
  options?: SchedulerOptions,
): ValidatedGraph {
  const normalizedOptions = normalizeOptions(options);
  const taskMap = normalizeTasks(tasks);
  const dependents = buildDependentsMap(taskMap);
  const topologicalOrder = computeTopologicalOrder(taskMap, dependents);

  return Object.freeze({
    tasks: taskMap,
    dependents,
    topologicalOrder,
    options: normalizedOptions,
  });
}

export function validateGraph(
  tasks: readonly TaskDefinition<unknown>[],
  options?: SchedulerOptions,
): void {
  buildValidatedGraph(tasks, options);
}

export function getTopologicalOrder(
  tasks: readonly TaskDefinition<unknown>[],
): string[] {
  return [...buildValidatedGraph(tasks).topologicalOrder];
}
