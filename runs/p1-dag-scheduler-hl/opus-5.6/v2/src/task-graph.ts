import {
  DependencyCycleError,
  DuplicateTaskError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from './errors.ts';
import { TaskIdQueue } from './task-id-queue.ts';
import type { TaskContext, TaskDefinition } from './types.ts';

export interface TaskNode {
  readonly id: string;
  /** Direct dependencies without repeats. */
  readonly dependencyIds: readonly string[];
  /** Direct dependents. */
  readonly dependentIds: readonly string[];
  readonly maxRetryCount: number;
  readonly retryDelayMs: number;
  run(context: TaskContext): unknown;
}

/** Validated snapshot of task definitions, keyed by task ID in topological order. */
export type TaskGraph = ReadonlyMap<string, TaskNode>;

/**
 * Validates the task graph and lists every task ID after its dependencies,
 * choosing the smallest ID whenever several tasks are available.
 */
export function computeTopologicalOrder(taskDefinitions: readonly TaskDefinition[]): string[] {
  return [...buildTaskGraph(taskDefinitions).keys()];
}

export function buildTaskGraph(taskDefinitions: readonly TaskDefinition[]): TaskGraph {
  const definitionById = indexTaskDefinitions(taskDefinitions);
  const dependencyIdsById = new Map<string, string[]>();
  const dependentIdsById = new Map<string, string[]>();

  for (const taskId of definitionById.keys()) {
    dependentIdsById.set(taskId, []);
  }

  // Link both directions of every dependency.
  for (const [taskId, definition] of definitionById) {
    const dependencyIds = [...new Set(definition.dependencyIds)];
    dependencyIdsById.set(taskId, dependencyIds);

    for (const dependencyId of dependencyIds) {
      const dependentIds = dependentIdsById.get(dependencyId);
      if (dependentIds === undefined) {
        throw new UnknownDependencyError(taskId, dependencyId);
      }
      dependentIds.push(taskId);
    }
  }

  const taskGraph = new Map<string, TaskNode>();
  for (const taskId of sortTaskIds(dependencyIdsById, dependentIdsById)) {
    const definition = definitionById.get(taskId)!;
    taskGraph.set(taskId, {
      id: taskId,
      dependencyIds: dependencyIdsById.get(taskId)!,
      dependentIds: dependentIdsById.get(taskId)!,
      maxRetryCount: definition.retryPolicy?.maxRetryCount ?? 0,
      retryDelayMs: definition.retryPolicy?.delayMs ?? 0,
      run: (context) => definition.run(context),
    });
  }
  return taskGraph;
}

function indexTaskDefinitions(taskDefinitions: readonly TaskDefinition[]): Map<string, TaskDefinition> {
  const definitionById = new Map<string, TaskDefinition>();

  for (const definition of taskDefinitions) {
    validateTaskSettings(definition);
    if (definitionById.has(definition.id)) {
      throw new DuplicateTaskError(definition.id);
    }
    definitionById.set(definition.id, definition);
  }

  return definitionById;
}

function validateTaskSettings({ id, retryPolicy }: TaskDefinition): void {
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigurationError('id', 'must be a non-blank string');
  }

  if (retryPolicy === undefined) {
    return;
  }

  if (typeof retryPolicy !== 'object' || retryPolicy === null) {
    throw new InvalidConfigurationError('retryPolicy', 'must be an object', id);
  }

  const { maxRetryCount, delayMs = 0 } = retryPolicy;
  if (!Number.isInteger(maxRetryCount) || maxRetryCount < 0) {
    throw new InvalidConfigurationError('retryPolicy.maxRetryCount', 'must be a finite integer >= 0', id);
  }
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new InvalidConfigurationError('retryPolicy.delayMs', 'must be a finite number >= 0', id);
  }
}

function sortTaskIds(
  dependencyIdsById: ReadonlyMap<string, readonly string[]>,
  dependentIdsById: ReadonlyMap<string, readonly string[]>,
): Set<string> {
  const sortedTaskIds = new Set<string>();
  const pendingDependencyCountById = new Map<string, number>();
  const readyTaskIds = new TaskIdQueue();

  for (const [taskId, dependencyIds] of dependencyIdsById) {
    pendingDependencyCountById.set(taskId, dependencyIds.length);
    if (dependencyIds.length === 0) {
      readyTaskIds.enqueue(taskId);
    }
  }

  let taskId = readyTaskIds.dequeue();
  while (taskId !== undefined) {
    sortedTaskIds.add(taskId);

    for (const dependentId of dependentIdsById.get(taskId)!) {
      const pendingDependencyCount = pendingDependencyCountById.get(dependentId)! - 1;
      pendingDependencyCountById.set(dependentId, pendingDependencyCount);
      if (pendingDependencyCount === 0) {
        readyTaskIds.enqueue(dependentId);
      }
    }

    taskId = readyTaskIds.dequeue();
  }

  if (sortedTaskIds.size < dependencyIdsById.size) {
    throw new DependencyCycleError(findDependencyCycle(dependencyIdsById, sortedTaskIds));
  }
  return sortedTaskIds;
}

/**
 * Finds a cycle among the tasks that could not be sorted. Each of them has at least one
 * unsorted dependency, so following those dependencies must revisit a task.
 */
function findDependencyCycle(
  dependencyIdsById: ReadonlyMap<string, readonly string[]>,
  sortedTaskIds: ReadonlySet<string>,
): string[] {
  const isUnsorted = (taskId: string): boolean => !sortedTaskIds.has(taskId);
  const visitedTaskIds = new Set<string>();

  let taskId = [...dependencyIdsById.keys()].find(isUnsorted)!;
  while (!visitedTaskIds.has(taskId)) {
    visitedTaskIds.add(taskId);
    taskId = dependencyIdsById.get(taskId)!.find(isUnsorted)!;
  }

  // Drop the path leading into the cycle, then start from the smallest ID for a stable report.
  const visitedPath = [...visitedTaskIds];
  const cycleTaskIds = visitedPath.slice(visitedPath.indexOf(taskId));
  const smallestTaskId = cycleTaskIds.reduce((smallestId, id) => (id < smallestId ? id : smallestId));
  const smallestIdx = cycleTaskIds.indexOf(smallestTaskId);
  return [...cycleTaskIds.slice(smallestIdx), ...cycleTaskIds.slice(0, smallestIdx), smallestTaskId];
}
