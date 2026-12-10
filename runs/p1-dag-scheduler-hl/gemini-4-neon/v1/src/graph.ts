import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type {
  FailureMode,
  RetryPolicy,
  SchedulerOptions,
  TaskDefinition,
  TaskFn,
} from './types.ts';

export function compareTaskIds(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export class MinHeap<T> {
  readonly #items: T[] = [];
  readonly #compare: (a: T, b: T) => number;

  constructor(compare: (a: T, b: T) => number) {
    this.#compare = compare;
  }

  get size(): number {
    return this.#items.length;
  }

  push(item: T): void {
    this.#items.push(item);
    this.#siftUp(this.#items.length - 1);
  }

  pop(): T | undefined {
    const length = this.#items.length;
    if (length === 0) return undefined;
    const top = this.#items[0];
    const last = this.#items.pop()!;
    if (length > 1) {
      this.#items[0] = last;
      this.#siftDown(0);
    }
    return top;
  }

  clear(): void {
    this.#items.length = 0;
  }

  #siftUp(index: number): void {
    let i = index;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.#compare(this.#items[i]!, this.#items[parent]!) < 0) {
        const tmp = this.#items[i]!;
        this.#items[i] = this.#items[parent]!;
        this.#items[parent] = tmp;
        i = parent;
      } else {
        break;
      }
    }
  }

  #siftDown(index: number): void {
    let i = index;
    const length = this.#items.length;
    while (true) {
      const left = (i << 1) + 1;
      const right = left + 1;
      let smallest = i;

      if (left < length && this.#compare(this.#items[left]!, this.#items[smallest]!) < 0) {
        smallest = left;
      }
      if (right < length && this.#compare(this.#items[right]!, this.#items[smallest]!) < 0) {
        smallest = right;
      }
      if (smallest === i) break;

      const tmp = this.#items[i]!;
      this.#items[i] = this.#items[smallest]!;
      this.#items[smallest] = tmp;
      i = smallest;
    }
  }
}

export interface NormalizedRetryPolicy {
  readonly maxRetries: number;
  readonly delayMs: number;
}

export interface NormalizedTask {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly retry: NormalizedRetryPolicy;
  readonly run: TaskFn;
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
  readonly options: NormalizedSchedulerOptions;
}

function validateRetryPolicy(retry: RetryPolicy | undefined, taskId: string): NormalizedRetryPolicy {
  if (retry === undefined) {
    return { maxRetries: 0, delayMs: 0 };
  }
  if (typeof retry !== 'object' || retry === null) {
    throw new InvalidConfigError(
      'retry',
      `Invalid retry policy for task "${taskId}": expected an object`,
      taskId,
    );
  }
  const { maxRetries, delayMs = 0 } = retry;
  if (typeof maxRetries !== 'number' || !Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigError(
      'retry.maxRetries',
      `Invalid retry.maxRetries for task "${taskId}": must be a finite integer >= 0`,
      taskId,
    );
  }
  if (typeof delayMs !== 'number' || !Number.isFinite(delayMs) || delayMs < 0) {
    throw new InvalidConfigError(
      'retry.delayMs',
      `Invalid retry.delayMs for task "${taskId}": must be a finite number >= 0`,
      taskId,
    );
  }
  return { maxRetries, delayMs };
}

export function validateOptions(options?: SchedulerOptions): NormalizedSchedulerOptions {
  if (options !== undefined && (typeof options !== 'object' || options === null)) {
    throw new InvalidConfigError('options', 'Invalid scheduler options: expected an object');
  }

  const concurrency = options?.concurrency ?? Infinity;
  if (
    typeof concurrency !== 'number' ||
    (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1))
  ) {
    throw new InvalidConfigError(
      'concurrency',
      'Invalid concurrency limit: must be Infinity or a positive integer >= 1',
    );
  }

  const failureMode = options?.failureMode ?? 'fail-fast';
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigError(
      'failureMode',
      `Invalid failureMode: "${String(failureMode)}". Must be "fail-fast" or "continue-on-error"`,
    );
  }

  if (options?.signal !== undefined && !(options.signal instanceof AbortSignal)) {
    throw new InvalidConfigError('signal', 'Invalid signal: must be an AbortSignal');
  }

  return options?.signal !== undefined
    ? { concurrency, failureMode, signal: options.signal }
    : { concurrency, failureMode };
}

function detectCycle(tasks: ReadonlyMap<string, NormalizedTask>): readonly string[] | null {
  const UNVISITED = 0;
  const VISITING = 1;
  const VISITED = 2;

  const state = new Map<string, number>();
  const sortedIds = [...tasks.keys()].sort(compareTaskIds);
  for (const id of sortedIds) {
    state.set(id, UNVISITED);
  }

  const stack: string[] = [];
  const stackIndex = new Map<string, number>();

  const dfs = (id: string): readonly string[] | null => {
    state.set(id, VISITING);
    stackIndex.set(id, stack.length);
    stack.push(id);

    const task = tasks.get(id)!;
    const deps = [...task.dependencies].sort(compareTaskIds);
    for (const depId of deps) {
      const depState = state.get(depId);
      if (depState === VISITING) {
        const startIdx = stackIndex.get(depId)!;
        return [...stack.slice(startIdx), depId];
      }
      if (depState === UNVISITED) {
        const cycle = dfs(depId);
        if (cycle !== null) return cycle;
      }
    }

    stack.pop();
    stackIndex.delete(id);
    state.set(id, VISITED);
    return null;
  };

  for (const id of sortedIds) {
    if (state.get(id) === UNVISITED) {
      const cycle = dfs(id);
      if (cycle !== null) return cycle;
    }
  }

  return null;
}

function computeTopologicalOrder(
  tasks: ReadonlyMap<string, NormalizedTask>,
  dependents: ReadonlyMap<string, readonly string[]>,
): readonly string[] {
  const inDegree = new Map<string, number>();
  const ready = new MinHeap<string>(compareTaskIds);

  for (const [id, task] of tasks) {
    const degree = task.dependencies.length;
    inDegree.set(id, degree);
    if (degree === 0) {
      ready.push(id);
    }
  }

  const order: string[] = [];
  while (ready.size > 0) {
    const current = ready.pop()!;
    order.push(current);

    const children = dependents.get(current)!;
    for (const childId of children) {
      const nextDegree = inDegree.get(childId)! - 1;
      inDegree.set(childId, nextDegree);
      if (nextDegree === 0) {
        ready.push(childId);
      }
    }
  }

  return order;
}

export function validateTaskGraph(
  tasks: readonly TaskDefinition[],
  options?: SchedulerOptions,
): ValidatedGraph {
  const normalizedOptions = validateOptions(options);

  if (!Array.isArray(tasks)) {
    throw new InvalidConfigError('tasks', 'Invalid tasks: expected an array');
  }

  const taskMap = new Map<string, NormalizedTask>();

  for (const rawTask of tasks) {
    if (typeof rawTask !== 'object' || rawTask === null) {
      throw new InvalidConfigError('task', 'Invalid task definition: expected an object');
    }

    if (typeof rawTask.id !== 'string' || rawTask.id.trim().length === 0) {
      throw new InvalidConfigError(
        'task.id',
        'Invalid task id: must be a non-empty, non-whitespace string',
      );
    }

    if (taskMap.has(rawTask.id)) {
      throw new DuplicateTaskError(rawTask.id);
    }

    if (typeof rawTask.run !== 'function') {
      throw new InvalidConfigError(
        'task.run',
        `Invalid task.run for task "${rawTask.id}": must be a function`,
        rawTask.id,
      );
    }

    let uniqueDeps: string[] = [];
    if (rawTask.dependencies !== undefined) {
      if (!Array.isArray(rawTask.dependencies)) {
        throw new InvalidConfigError(
          'task.dependencies',
          `Invalid task.dependencies for task "${rawTask.id}": must be an array of strings`,
          rawTask.id,
        );
      }
      const seenDeps = new Set<string>();
      for (const dep of rawTask.dependencies) {
        if (typeof dep !== 'string') {
          throw new InvalidConfigError(
            'task.dependencies',
            `Invalid dependency in task "${rawTask.id}": must be a string`,
            rawTask.id,
          );
        }
        if (!seenDeps.has(dep)) {
          seenDeps.add(dep);
          uniqueDeps.push(dep);
        }
      }
    }

    const retry = validateRetryPolicy(rawTask.retry, rawTask.id);

    taskMap.set(rawTask.id, {
      id: rawTask.id,
      dependencies: uniqueDeps,
      retry,
      run: rawTask.run,
    });
  }

  const dependentsMap = new Map<string, string[]>();
  for (const id of taskMap.keys()) {
    dependentsMap.set(id, []);
  }

  for (const [id, task] of taskMap) {
    for (const depId of task.dependencies) {
      if (!taskMap.has(depId)) {
        throw new UnknownDependencyError(id, depId);
      }
      dependentsMap.get(depId)!.push(id);
    }
  }

  const cycle = detectCycle(taskMap);
  if (cycle !== null) {
    throw new CycleDetectedError(cycle);
  }

  const topologicalOrder = computeTopologicalOrder(taskMap, dependentsMap);

  return {
    tasks: taskMap,
    dependents: dependentsMap,
    topologicalOrder,
    options: normalizedOptions,
  };
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  const graph = validateTaskGraph(tasks);
  return [...graph.topologicalOrder];
}
