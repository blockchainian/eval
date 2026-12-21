import {
  CyclicDependencyError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type {
  FailureMode,
  RetryPolicy,
  SchedulerOptions,
  TaskDefinition,
} from './types.ts';

export interface ResolvedRetryPolicy {
  readonly maxRetries: number;
  readonly delayMs: number;
}

export interface NormalizedTask {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly retry: ResolvedRetryPolicy;
  readonly run: TaskDefinition['run'];
}

export interface ValidatedSchedulerOptions {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly signal?: AbortSignal;
}

export interface ValidatedGraph {
  readonly tasks: ReadonlyMap<string, NormalizedTask>;
  readonly dependents: ReadonlyMap<string, readonly string[]>;
  readonly topologicalOrder: readonly string[];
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

export class TaskIdMinHeap {
  readonly #items: string[] = [];

  get size(): number {
    return this.#items.length;
  }

  push(id: string): void {
    this.#items.push(id);
    this.#siftUp(this.#items.length - 1);
  }

  pop(): string | undefined {
    if (this.#items.length === 0) {
      return undefined;
    }

    const top = this.#items[0];
    const last = this.#items.pop();

    if (this.#items.length > 0 && last !== undefined) {
      this.#items[0] = last;
      this.#siftDown(0);
    }

    return top;
  }

  #siftUp(index: number): void {
    let current = index;

    while (current > 0) {
      const parent = (current - 1) >> 1;
      const currentVal = this.#items[current];
      const parentVal = this.#items[parent];

      if (
        currentVal === undefined ||
        parentVal === undefined ||
        compareTaskIds(currentVal, parentVal) >= 0
      ) {
        break;
      }

      this.#items[current] = parentVal;
      this.#items[parent] = currentVal;
      current = parent;
    }
  }

  #siftDown(index: number): void {
    let current = index;
    const length = this.#items.length;

    while (true) {
      const left = current * 2 + 1;
      const right = left + 1;
      let smallest = current;

      const smallestVal = this.#items[smallest];
      const leftVal = this.#items[left];

      if (
        left < length &&
        leftVal !== undefined &&
        smallestVal !== undefined &&
        compareTaskIds(leftVal, smallestVal) < 0
      ) {
        smallest = left;
      }

      const updatedSmallestVal = this.#items[smallest];
      const rightVal = this.#items[right];

      if (
        right < length &&
        rightVal !== undefined &&
        updatedSmallestVal !== undefined &&
        compareTaskIds(rightVal, updatedSmallestVal) < 0
      ) {
        smallest = right;
      }

      if (smallest === current) {
        break;
      }

      const currentVal = this.#items[current];
      const targetVal = this.#items[smallest];

      if (currentVal !== undefined && targetVal !== undefined) {
        this.#items[current] = targetVal;
        this.#items[smallest] = currentVal;
      }

      current = smallest;
    }
  }
}

export function validateSchedulerOptions(
  options: SchedulerOptions = {}
): ValidatedSchedulerOptions {
  const concurrency = options.concurrency ?? Infinity;
  const isValidConcurrency =
    concurrency === Infinity ||
    (typeof concurrency === 'number' &&
      Number.isInteger(concurrency) &&
      concurrency >= 1);

  if (!isValidConcurrency) {
    throw new InvalidConfigError(
      'concurrency',
      `Invalid concurrency limit: ${String(concurrency)}. Must be Infinity or a positive integer >= 1.`
    );
  }

  const failureMode = options.failureMode ?? 'fail-fast';

  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigError(
      'failureMode',
      `Invalid failureMode: ${String(failureMode)}. Must be "fail-fast" or "continue-on-error".`
    );
  }

  return {
    concurrency,
    failureMode,
    signal: options.signal,
  };
}

function validateRetryPolicy(
  taskId: string,
  retry: RetryPolicy | undefined
): ResolvedRetryPolicy {
  if (retry === undefined) {
    return { maxRetries: 0, delayMs: 0 };
  }

  if (typeof retry !== 'object' || retry === null) {
    throw new InvalidConfigError(
      'retry',
      `Invalid retry policy for task "${taskId}": must be an object.`
    );
  }

  const { maxRetries, delayMs = 0 } = retry;

  if (
    typeof maxRetries !== 'number' ||
    !Number.isInteger(maxRetries) ||
    maxRetries < 0
  ) {
    throw new InvalidConfigError(
      'retry.maxRetries',
      `Invalid retry.maxRetries for task "${taskId}": ${String(maxRetries)}. Must be a finite integer >= 0.`
    );
  }

  if (
    typeof delayMs !== 'number' ||
    !Number.isFinite(delayMs) ||
    delayMs < 0
  ) {
    throw new InvalidConfigError(
      'retry.delayMs',
      `Invalid retry.delayMs for task "${taskId}": ${String(delayMs)}. Must be a finite number >= 0.`
    );
  }

  return { maxRetries, delayMs };
}

function findCycle(
  tasks: ReadonlyMap<string, NormalizedTask>
): readonly string[] {
  const sortedIds = [...tasks.keys()].sort(compareTaskIds);
  const visitState = new Map<string, number>();
  const stack: string[] = [];
  const stackIndex = new Map<string, number>();

  function dfs(taskId: string): readonly string[] | undefined {
    visitState.set(taskId, 1);
    stackIndex.set(taskId, stack.length);
    stack.push(taskId);

    const task = tasks.get(taskId);

    if (task !== undefined) {
      for (const depId of task.dependencies) {
        const depState = visitState.get(depId) ?? 0;

        if (depState === 1) {
          const startIdx = stackIndex.get(depId) ?? 0;
          return [...stack.slice(startIdx), depId];
        }

        if (depState === 0) {
          const found = dfs(depId);

          if (found !== undefined) {
            return found;
          }
        }
      }
    }

    stack.pop();
    stackIndex.delete(taskId);
    visitState.set(taskId, 2);
    return undefined;
  }

  for (const id of sortedIds) {
    if ((visitState.get(id) ?? 0) === 0) {
      const cycle = dfs(id);

      if (cycle !== undefined) {
        return cycle;
      }
    }
  }

  return [];
}

export function buildValidatedGraph(
  taskDefinitions: readonly TaskDefinition[]
): ValidatedGraph {
  const tasks = new Map<string, NormalizedTask>();

  for (const def of taskDefinitions) {
    if (typeof def.id !== 'string' || def.id.trim().length === 0) {
      throw new InvalidConfigError(
        'taskId',
        'Invalid task ID: must be a non-empty, non-whitespace string.'
      );
    }

    if (tasks.has(def.id)) {
      throw new DuplicateTaskError(def.id);
    }

    const retry = validateRetryPolicy(def.id, def.retry);
    const uniqueDeps = Array.from(new Set(def.dependencies ?? [])).sort(
      compareTaskIds
    );

    tasks.set(def.id, {
      id: def.id,
      dependencies: uniqueDeps,
      retry,
      run: def.run,
    });
  }

  const dependentsMap = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const id of tasks.keys()) {
    dependentsMap.set(id, []);
  }

  for (const task of tasks.values()) {
    for (const depId of task.dependencies) {
      if (!tasks.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }

      dependentsMap.get(depId)?.push(task.id);
    }

    inDegree.set(task.id, task.dependencies.length);
  }

  for (const depList of dependentsMap.values()) {
    depList.sort(compareTaskIds);
  }

  const readyHeap = new TaskIdMinHeap();

  for (const [id, degree] of inDegree.entries()) {
    if (degree === 0) {
      readyHeap.push(id);
    }
  }

  const topologicalOrder: string[] = [];

  while (readyHeap.size > 0) {
    const currentId = readyHeap.pop();

    if (currentId === undefined) {
      break;
    }

    topologicalOrder.push(currentId);

    const children = dependentsMap.get(currentId) ?? [];

    for (const childId of children) {
      const nextDegree = (inDegree.get(childId) ?? 0) - 1;
      inDegree.set(childId, nextDegree);

      if (nextDegree === 0) {
        readyHeap.push(childId);
      }
    }
  }

  if (topologicalOrder.length !== tasks.size) {
    throw new CyclicDependencyError(findCycle(tasks));
  }

  return {
    tasks,
    dependents: dependentsMap,
    topologicalOrder,
  };
}

export function validateTaskGraph(
  tasks: readonly TaskDefinition[],
  options?: SchedulerOptions
): void {
  validateSchedulerOptions(options);
  buildValidatedGraph(tasks);
}

export function computeTopologicalOrder(
  tasks: readonly TaskDefinition[]
): string[] {
  const graph = buildValidatedGraph(tasks);
  return [...graph.topologicalOrder];
}
