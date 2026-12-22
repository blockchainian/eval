import {
  DependencyCycleError,
  DuplicateTaskError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from './errors.ts';
import { TaskIdQueue } from './task-id-queue.ts';

export interface TaskContext {
  readonly taskId: string;
  /** 1-based attempt number. */
  readonly attempt: number;
  /** Aborted when the run is cancelled, externally or by fail-fast. */
  readonly signal: AbortSignal;
  /** Frozen outputs of the task's direct dependencies, keyed by task ID. */
  readonly dependencyOutputs: Readonly<Record<string, unknown>>;
}

export interface RetryPolicy {
  /** Retries allowed after the initial attempt. */
  readonly maxRetries: number;
  /** Wait before each retry; defaults to 0. */
  readonly delayMs?: number;
}

export interface TaskDefinition {
  readonly id: string;
  readonly dependencies?: readonly string[];
  readonly retry?: RetryPolicy;
  /** May return its output directly or as a promise. */
  readonly run: (context: TaskContext) => unknown;
}

/** Validated snapshot of a task definition. */
export interface GraphTask {
  readonly id: string;
  readonly dependencyIds: ReadonlySet<string>;
  readonly dependentIds: readonly string[];
  readonly retry: Required<RetryPolicy>;
  readonly run: (context: TaskContext) => unknown;
}

export interface TaskGraph {
  /** Tasks in definition order. */
  readonly tasks: ReadonlyMap<string, GraphTask>;
  readonly topologicalOrder: readonly string[];
}

/** Validates the definitions and snapshots them, so later caller mutations cannot affect a run. */
export function buildTaskGraph(definitions: readonly TaskDefinition[]): TaskGraph {
  const tasks = new Map<string, GraphTask & { readonly dependentIds: string[] }>();

  for (const definition of definitions) {
    const { id } = definition;
    if (typeof id !== 'string' || id.trim() === '') {
      throw new InvalidConfigurationError('id', 'must be a non-blank string', id);
    }
    if (typeof definition.run !== 'function') {
      throw new InvalidConfigurationError('run', 'must be a function', id);
    }

    const retry = resolveRetryPolicy(definition);
    if (tasks.has(id)) {
      throw new DuplicateTaskError(id);
    }

    tasks.set(id, {
      id,
      dependencyIds: new Set(definition.dependencies),
      dependentIds: [],
      retry,
      run: definition.run.bind(definition),
    });
  }

  for (const task of tasks.values()) {
    for (const dependencyId of task.dependencyIds) {
      const dependency = tasks.get(dependencyId);
      if (dependency === undefined) {
        throw new UnknownDependencyError(task.id, dependencyId);
      }
      dependency.dependentIds.push(task.id);
    }
  }

  // Sorting makes the order in which dependents are visited independent of definition order.
  for (const task of tasks.values()) {
    task.dependentIds.sort();
  }

  return { tasks, topologicalOrder: computeTopologicalOrder(tasks) };
}

function resolveRetryPolicy({ id, retry = { maxRetries: 0 } }: TaskDefinition): Required<RetryPolicy> {
  if (typeof retry !== 'object' || retry === null) {
    throw new InvalidConfigurationError('retry', 'must be a retry policy object', id);
  }

  const { maxRetries, delayMs = 0 } = retry;
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigurationError('retry.maxRetries', 'must be a finite integer >= 0', id);
  }
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new InvalidConfigurationError('retry.delayMs', 'must be a finite number >= 0', id);
  }

  return { maxRetries, delayMs };
}

function computeTopologicalOrder(tasks: ReadonlyMap<string, GraphTask>): string[] {
  const unorderedDependencyCounts = new Map<string, number>();
  const readyIds = new TaskIdQueue();
  for (const task of tasks.values()) {
    unorderedDependencyCounts.set(task.id, task.dependencyIds.size);
    if (task.dependencyIds.size === 0) {
      readyIds.push(task.id);
    }
  }

  const order: string[] = [];
  while (readyIds.size > 0) {
    const taskId = readyIds.popSmallest()!;
    order.push(taskId);
    unorderedDependencyCounts.delete(taskId);

    for (const dependentId of tasks.get(taskId)!.dependentIds) {
      const remainingCount = unorderedDependencyCounts.get(dependentId)! - 1;
      unorderedDependencyCounts.set(dependentId, remainingCount);
      if (remainingCount === 0) {
        readyIds.push(dependentId);
      }
    }
  }

  if (order.length < tasks.size) {
    const unorderedIds = new Set(unorderedDependencyCounts.keys());
    throw new DependencyCycleError(findCycle(tasks, unorderedIds));
  }
  return order;
}

/**
 * Every unordered task has at least one unordered dependency, so following
 * those dependencies from any unordered task must eventually revisit a task.
 */
function findCycle(tasks: ReadonlyMap<string, GraphTask>, unorderedIds: ReadonlySet<string>): string[] {
  const path: string[] = [];
  const pathIndexes = new Map<string, number>();
  let [currentId] = unorderedIds as Iterable<string>;

  while (!pathIndexes.has(currentId!)) {
    pathIndexes.set(currentId!, path.length);
    path.push(currentId!);

    for (const dependencyId of tasks.get(currentId!)!.dependencyIds) {
      if (unorderedIds.has(dependencyId)) {
        currentId = dependencyId;
        break;
      }
    }
  }

  // Drop the lead-in to the cycle, then rotate so the smallest ID comes first.
  const cycleIds = path.slice(pathIndexes.get(currentId!)!);
  const smallestId = cycleIds.reduce((smallest, taskId) => (taskId < smallest ? taskId : smallest));
  const smallestIndex = cycleIds.indexOf(smallestId);
  return [...cycleIds.slice(smallestIndex), ...cycleIds.slice(0, smallestIndex), smallestId];
}
