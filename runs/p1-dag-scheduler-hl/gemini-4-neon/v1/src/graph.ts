import {
  CyclicDependencyError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type {
  FailureMode,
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

export interface NormalizedSchedulerConfig {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
}

export interface ValidatedGraph {
  readonly tasks: ReadonlyMap<string, NormalizedTask>;
  readonly dependents: ReadonlyMap<string, readonly string[]>;
  readonly topologicalOrder: readonly string[];
  readonly config: NormalizedSchedulerConfig;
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

export function insertSorted(list: string[], id: string): void {
  let low = 0;
  let high = list.length;

  while (low < high) {
    const mid = (low + high) >>> 1;
    const candidate = list[mid]!;
    if (compareTaskIds(candidate, id) < 0) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  list.splice(low, 0, id);
}

function validateConfig(options?: SchedulerOptions): NormalizedSchedulerConfig {
  const concurrency = options?.concurrency ?? Infinity;
  const isValidConcurrency =
    concurrency === Infinity ||
    (typeof concurrency === 'number' &&
      Number.isInteger(concurrency) &&
      concurrency >= 1);

  if (!isValidConcurrency) {
    throw new InvalidConfigError(
      'concurrency',
      `Invalid concurrency limit: expected Infinity or an integer >= 1, got ${String(concurrency)}`
    );
  }

  const failureMode = options?.failureMode ?? 'fail-fast';
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigError(
      'failureMode',
      `Invalid failureMode: expected "fail-fast" or "continue-on-error", got ${String(failureMode)}`
    );
  }

  return { concurrency, failureMode };
}

function normalizeRetryPolicy(
  task: TaskDefinition
): NormalizedRetryPolicy {
  if (task.retry === undefined) {
    return { maxRetries: 0, delayMs: 0 };
  }

  if (typeof task.retry !== 'object' || task.retry === null) {
    throw new InvalidConfigError(
      'retry',
      `Invalid retry policy for task "${task.id}": expected an object`,
      task.id
    );
  }

  const { maxRetries, delayMs = 0 } = task.retry;

  if (
    typeof maxRetries !== 'number' ||
    !Number.isInteger(maxRetries) ||
    maxRetries < 0
  ) {
    throw new InvalidConfigError(
      'retry.maxRetries',
      `Invalid retry.maxRetries for task "${task.id}": expected a finite integer >= 0, got ${String(maxRetries)}`,
      task.id
    );
  }

  if (
    typeof delayMs !== 'number' ||
    !Number.isFinite(delayMs) ||
    delayMs < 0
  ) {
    throw new InvalidConfigError(
      'retry.delayMs',
      `Invalid retry.delayMs for task "${task.id}": expected a finite number >= 0, got ${String(delayMs)}`,
      task.id
    );
  }

  return { maxRetries, delayMs };
}

function findCycle(tasks: ReadonlyMap<string, NormalizedTask>): string[] {
  const state = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const stackIndex = new Map<string, number>();

  const sortedIds = [...tasks.keys()].sort(compareTaskIds);
  for (const id of sortedIds) {
    state.set(id, 0);
  }

  function visit(id: string): string[] | undefined {
    state.set(id, 1);
    stackIndex.set(id, stack.length);
    stack.push(id);

    const task = tasks.get(id)!;
    const sortedDeps = [...task.dependencies].sort(compareTaskIds);

    for (const depId of sortedDeps) {
      const depState = state.get(depId);
      if (depState === 1) {
        const startIdx = stackIndex.get(depId)!;
        return [...stack.slice(startIdx), depId];
      }

      if (depState === 0) {
        const found = visit(depId);
        if (found !== undefined) {
          return found;
        }
      }
    }

    stack.pop();
    stackIndex.delete(id);
    state.set(id, 2);
    return undefined;
  }

  for (const id of sortedIds) {
    if (state.get(id) === 0) {
      const found = visit(id);
      if (found !== undefined) {
        return found;
      }
    }
  }

  return [];
}

export function buildValidatedGraph(
  taskDefinitions: readonly TaskDefinition[],
  options?: SchedulerOptions
): ValidatedGraph {
  const config = validateConfig(options);

  const tasks = new Map<string, NormalizedTask>();
  for (const def of taskDefinitions) {
    if (typeof def.id !== 'string' || def.id.trim().length === 0) {
      throw new InvalidConfigError(
        'taskId',
        `Invalid task ID: expected a non-empty, non-whitespace string, got ${JSON.stringify(def.id)}`
      );
    }

    if (tasks.has(def.id)) {
      throw new DuplicateTaskError(def.id);
    }

    const retry = normalizeRetryPolicy(def);
    const uniqueDeps = def.dependencies
      ? [...new Set(def.dependencies)]
      : [];

    tasks.set(def.id, {
      id: def.id,
      dependencies: Object.freeze(uniqueDeps),
      retry,
      run: def.run,
    });
  }

  const dependentsMap = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const id of tasks.keys()) {
    dependentsMap.set(id, []);
    inDegree.set(id, 0);
  }

  for (const task of tasks.values()) {
    for (const depId of task.dependencies) {
      if (!tasks.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }

      dependentsMap.get(depId)!.push(task.id);
      inDegree.set(task.id, inDegree.get(task.id)! + 1);
    }
  }

  const ready: string[] = [];
  for (const [id, degree] of inDegree) {
    if (degree === 0) {
      insertSorted(ready, id);
    }
  }

  const topologicalOrder: string[] = [];
  while (ready.length > 0) {
    const id = ready.shift()!;
    topologicalOrder.push(id);

    const dependents = dependentsMap.get(id)!;
    for (const depOfId of dependents) {
      const nextDegree = inDegree.get(depOfId)! - 1;
      inDegree.set(depOfId, nextDegree);
      if (nextDegree === 0) {
        insertSorted(ready, depOfId);
      }
    }
  }

  if (topologicalOrder.length !== tasks.size) {
    throw new CyclicDependencyError(findCycle(tasks));
  }

  const frozenDependents = new Map<string, readonly string[]>();
  for (const [id, list] of dependentsMap) {
    list.sort(compareTaskIds);
    frozenDependents.set(id, Object.freeze(list));
  }

  return {
    tasks,
    dependents: frozenDependents,
    topologicalOrder: Object.freeze(topologicalOrder),
    config,
  };
}

export function validateTaskGraph(
  tasks: readonly TaskDefinition[],
  options?: SchedulerOptions
): void {
  buildValidatedGraph(tasks, options);
}

export function sortTasksTopologically(
  tasks: readonly TaskDefinition[]
): string[] {
  const graph = buildValidatedGraph(tasks);
  return [...graph.topologicalOrder];
}
