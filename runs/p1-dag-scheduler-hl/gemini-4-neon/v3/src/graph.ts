import {
  CyclicDependencyError,
  DuplicateTaskError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from './errors.ts';
import type {
  FailureMode,
  RetryPolicy,
  SchedulerOptions,
  TaskDefinition,
  TaskFunction,
} from './types.ts';

export interface NormalizedRetryPolicy {
  readonly maxRetries: number;
  readonly delayMs: number;
}

export interface NormalizedTask {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly retry: NormalizedRetryPolicy;
  readonly run: TaskFunction;
}

export interface NormalizedSchedulerOptions {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly signal?: AbortSignal;
}

export interface ValidatedGraph {
  readonly tasks: ReadonlyMap<string, NormalizedTask>;
  readonly dependents: ReadonlyMap<string, readonly string[]>;
  readonly topologicalOrder: readonly string[];
}

const DEFAULT_RETRY_POLICY: NormalizedRetryPolicy = Object.freeze({
  maxRetries: 0,
  delayMs: 0,
});

export function compareTaskIds(left: string, right: string): number {
  if (left < right) {
    return -1;
  }

  if (left > right) {
    return 1;
  }

  return 0;
}

export function validateSchedulerOptions(
  options?: SchedulerOptions
): NormalizedSchedulerOptions {
  const concurrency = options?.concurrency ?? Infinity;

  if (
    typeof concurrency !== 'number' ||
    (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1))
  ) {
    throw new InvalidConfigurationError(
      'concurrency',
      `Invalid concurrency limit: expected Infinity or a positive integer >= 1, received ${String(concurrency)}.`
    );
  }

  const failureMode = options?.failureMode ?? 'fail-fast';

  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigurationError(
      'failureMode',
      `Invalid failure mode: expected "fail-fast" or "continue-on-error", received ${String(failureMode)}.`
    );
  }

  if (options?.signal !== undefined) {
    return {
      concurrency,
      failureMode,
      signal: options.signal,
    };
  }

  return {
    concurrency,
    failureMode,
  };
}

function normalizeRetryPolicy(
  retry: RetryPolicy | undefined,
  taskId: string
): NormalizedRetryPolicy {
  if (retry === undefined) {
    return DEFAULT_RETRY_POLICY;
  }

  if (typeof retry !== 'object' || retry === null || Array.isArray(retry)) {
    throw new InvalidConfigurationError(
      'retry',
      `Invalid retry policy for task "${taskId}": expected an object.`,
      taskId
    );
  }

  const { maxRetries, delayMs } = retry;

  if (
    typeof maxRetries !== 'number' ||
    !Number.isInteger(maxRetries) ||
    maxRetries < 0
  ) {
    throw new InvalidConfigurationError(
      'retry.maxRetries',
      `Invalid retry.maxRetries for task "${taskId}": expected a finite integer >= 0, received ${String(maxRetries)}.`,
      taskId
    );
  }

  const normalizedDelay = delayMs === undefined ? 0 : delayMs;

  if (
    typeof normalizedDelay !== 'number' ||
    !Number.isFinite(normalizedDelay) ||
    normalizedDelay < 0
  ) {
    throw new InvalidConfigurationError(
      'retry.delayMs',
      `Invalid retry.delayMs for task "${taskId}": expected a finite number >= 0, received ${String(delayMs)}.`,
      taskId
    );
  }

  return Object.freeze({
    maxRetries,
    delayMs: normalizedDelay,
  });
}

function deduplicateDependencies(
  dependencies: readonly string[] | undefined
): readonly string[] {
  if (dependencies === undefined || dependencies.length === 0) {
    return Object.freeze([]);
  }

  const seen = new Set<string>();
  const unique: string[] = [];

  for (const dependencyId of dependencies) {
    if (!seen.has(dependencyId)) {
      seen.add(dependencyId);
      unique.push(dependencyId);
    }
  }

  return Object.freeze(unique);
}

function pushMinHeap(heap: string[], value: string): void {
  heap.push(value);
  let index = heap.length - 1;

  while (index > 0) {
    const parentIndex = (index - 1) >> 1;
    const parent = heap[parentIndex]!;
    const current = heap[index]!;

    if (compareTaskIds(current, parent) >= 0) {
      break;
    }

    heap[parentIndex] = current;
    heap[index] = parent;
    index = parentIndex;
  }
}

function popMinHeap(heap: string[]): string | undefined {
  if (heap.length === 0) {
    return undefined;
  }

  const min = heap[0]!;
  const last = heap.pop()!;

  if (heap.length === 0) {
    return min;
  }

  heap[0] = last;
  let index = 0;
  const length = heap.length;

  while (true) {
    const leftIndex = index * 2 + 1;
    const rightIndex = leftIndex + 1;
    let smallestIndex = index;

    if (
      leftIndex < length &&
      compareTaskIds(heap[leftIndex]!, heap[smallestIndex]!) < 0
    ) {
      smallestIndex = leftIndex;
    }

    if (
      rightIndex < length &&
      compareTaskIds(heap[rightIndex]!, heap[smallestIndex]!) < 0
    ) {
      smallestIndex = rightIndex;
    }

    if (smallestIndex === index) {
      break;
    }

    const current = heap[index]!;
    heap[index] = heap[smallestIndex]!;
    heap[smallestIndex] = current;
    index = smallestIndex;
  }

  return min;
}

function buildDependentsMap(
  taskMap: ReadonlyMap<string, NormalizedTask>
): Map<string, readonly string[]> {
  const mutableDependents = new Map<string, string[]>();

  for (const taskId of taskMap.keys()) {
    mutableDependents.set(taskId, []);
  }

  for (const task of taskMap.values()) {
    for (const dependencyId of task.dependencies) {
      mutableDependents.get(dependencyId)!.push(task.id);
    }
  }

  const dependents = new Map<string, readonly string[]>();

  for (const [taskId, dependentList] of mutableDependents) {
    dependentList.sort(compareTaskIds);
    dependents.set(taskId, Object.freeze(dependentList));
  }

  return dependents;
}

function findCycle(
  taskMap: ReadonlyMap<string, NormalizedTask>,
  remainingIds: readonly string[]
): readonly string[] {
  const remainingSet = new Set<string>(remainingIds);
  const sortedIds = [...remainingIds].sort(compareTaskIds);
  const visitState = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const stackIndex = new Map<string, number>();

  for (const id of sortedIds) {
    visitState.set(id, 0);
  }

  function visit(taskId: string): readonly string[] | undefined {
    visitState.set(taskId, 1);
    stackIndex.set(taskId, stack.length);
    stack.push(taskId);

    const task = taskMap.get(taskId)!;
    const sortedDependencies = [...task.dependencies]
      .filter((dependencyId) => remainingSet.has(dependencyId))
      .sort(compareTaskIds);

    for (const dependencyId of sortedDependencies) {
      const state = visitState.get(dependencyId);

      if (state === 1) {
        const cycleStart = stackIndex.get(dependencyId)!;
        return [...stack.slice(cycleStart), dependencyId];
      }

      if (state === 0) {
        const found = visit(dependencyId);

        if (found !== undefined) {
          return found;
        }
      }
    }

    stack.pop();
    stackIndex.delete(taskId);
    visitState.set(taskId, 2);

    return undefined;
  }

  for (const id of sortedIds) {
    if (visitState.get(id) === 0) {
      const cycle = visit(id);

      if (cycle !== undefined) {
        return cycle;
      }
    }
  }

  return [];
}

function computeTopologicalOrder(
  taskMap: ReadonlyMap<string, NormalizedTask>,
  dependents: ReadonlyMap<string, readonly string[]>
): readonly string[] {
  const inDegree = new Map<string, number>();
  const readyHeap: string[] = [];

  for (const task of taskMap.values()) {
    const degree = task.dependencies.length;
    inDegree.set(task.id, degree);

    if (degree === 0) {
      pushMinHeap(readyHeap, task.id);
    }
  }

  const order: string[] = [];

  while (readyHeap.length > 0) {
    const currentId = popMinHeap(readyHeap)!;
    order.push(currentId);

    const taskDependents = dependents.get(currentId)!;

    for (const dependentId of taskDependents) {
      const nextDegree = inDegree.get(dependentId)! - 1;
      inDegree.set(dependentId, nextDegree);

      if (nextDegree === 0) {
        pushMinHeap(readyHeap, dependentId);
      }
    }
  }

  if (order.length < taskMap.size) {
    const remainingIds: string[] = [];

    for (const [taskId, degree] of inDegree) {
      if (degree > 0) {
        remainingIds.push(taskId);
      }
    }

    throw new CyclicDependencyError(findCycle(taskMap, remainingIds));
  }

  return Object.freeze(order);
}

export function validateGraph(tasks: readonly TaskDefinition[]): ValidatedGraph {
  const taskMap = new Map<string, NormalizedTask>();

  for (const task of tasks) {
    if (typeof task.id !== 'string' || task.id.trim().length === 0) {
      throw new InvalidConfigurationError(
        'taskId',
        'Invalid task identifier: expected a non-empty string.'
      );
    }

    if (taskMap.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    const retry = normalizeRetryPolicy(task.retry, task.id);
    const dependencies = deduplicateDependencies(task.dependencies);

    taskMap.set(
      task.id,
      Object.freeze({
        id: task.id,
        dependencies,
        retry,
        run: task.run,
      })
    );
  }

  for (const task of taskMap.values()) {
    for (const dependencyId of task.dependencies) {
      if (!taskMap.has(dependencyId)) {
        throw new UnknownDependencyError(task.id, dependencyId);
      }
    }
  }

  const dependents = buildDependentsMap(taskMap);
  const topologicalOrder = computeTopologicalOrder(taskMap, dependents);

  return Object.freeze({
    tasks: taskMap,
    dependents,
    topologicalOrder,
  });
}

export function sortTasksTopologically(
  tasks: readonly TaskDefinition[]
): readonly string[] {
  return validateGraph(tasks).topologicalOrder;
}
