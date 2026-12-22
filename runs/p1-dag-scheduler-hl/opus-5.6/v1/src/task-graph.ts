import {
  DependencyCycleError,
  DuplicateTaskError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from './errors.ts';
import { ReadyQueue } from './ready-queue.ts';
import type { RetryPolicy, TaskDefinition } from './types.ts';

export interface TaskNode {
  readonly id: string;
  readonly dependencyIds: readonly string[];
  readonly dependentIds: readonly string[];
  readonly retry: Required<RetryPolicy>;
  readonly run: TaskDefinition['run'];
}

/** A validated, acyclic task graph with defaults applied. */
export interface TaskGraph {
  readonly nodes: ReadonlyMap<string, TaskNode>;
  readonly topologicalOrder: readonly string[];
}

/** Validates the definitions and throws a SchedulerValidationError if they are invalid. */
export function buildTaskGraph(definitions: readonly TaskDefinition[]): TaskGraph {
  const definitionsById = indexDefinitions(definitions);
  const dependencyIdsByTask = collectDependencyIds(definitionsById);
  const dependentIdsByTask = collectDependentIds(dependencyIdsByTask);
  const topologicalOrder = sortTopologically(dependencyIdsByTask, dependentIdsByTask);

  const nodes = new Map<string, TaskNode>();

  for (const [taskId, definition] of definitionsById) {
    nodes.set(taskId, {
      id: taskId,
      dependencyIds: dependencyIdsByTask.get(taskId)!,
      dependentIds: dependentIdsByTask.get(taskId)!,
      retry: {
        maxRetries: definition.retry?.maxRetries ?? 0,
        delayMs: definition.retry?.delayMs ?? 0,
      },
      run: definition.run,
    });
  }

  return { nodes, topologicalOrder };
}

function indexDefinitions(definitions: readonly TaskDefinition[]): Map<string, TaskDefinition> {
  for (const definition of definitions) {
    validateTaskId(definition.id);
    validateRetryPolicy(definition);
  }

  const definitionsById = new Map<string, TaskDefinition>();

  for (const definition of definitions) {
    if (definitionsById.has(definition.id)) {
      throw new DuplicateTaskError(definition.id);
    }

    definitionsById.set(definition.id, definition);
  }

  return definitionsById;
}

function validateTaskId(taskId: string): void {
  if (typeof taskId !== 'string' || taskId.trim() === '') {
    throw new InvalidConfigurationError('task.id', 'must be a non-blank string');
  }
}

function validateRetryPolicy({ id, retry }: TaskDefinition): void {
  if (retry === undefined) {
    return;
  }

  if (!Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigurationError('retry.maxRetries', 'must be a finite integer >= 0', id);
  }

  if (retry.delayMs !== undefined && (!Number.isFinite(retry.delayMs) || retry.delayMs < 0)) {
    throw new InvalidConfigurationError('retry.delayMs', 'must be a finite number >= 0', id);
  }
}

function collectDependencyIds(
  definitionsById: ReadonlyMap<string, TaskDefinition>,
): Map<string, string[]> {
  const dependencyIdsByTask = new Map<string, string[]>();

  for (const [taskId, definition] of definitionsById) {
    const dependencyIds = [...new Set(definition.dependencies)];

    for (const dependencyId of dependencyIds) {
      if (!definitionsById.has(dependencyId)) {
        throw new UnknownDependencyError(taskId, dependencyId);
      }
    }

    dependencyIdsByTask.set(taskId, dependencyIds);
  }

  return dependencyIdsByTask;
}

function collectDependentIds(
  dependencyIdsByTask: ReadonlyMap<string, readonly string[]>,
): Map<string, string[]> {
  const sortedTaskIds = [...dependencyIdsByTask.keys()].sort();
  const dependentIdsByTask = new Map<string, string[]>();

  for (const taskId of sortedTaskIds) {
    dependentIdsByTask.set(taskId, []);
  }

  for (const taskId of sortedTaskIds) {
    for (const dependencyId of dependencyIdsByTask.get(taskId)!) {
      dependentIdsByTask.get(dependencyId)!.push(taskId);
    }
  }

  return dependentIdsByTask;
}

function sortTopologically(
  dependencyIdsByTask: ReadonlyMap<string, readonly string[]>,
  dependentIdsByTask: ReadonlyMap<string, readonly string[]>,
): string[] {
  const unsatisfiedCounts = new Map<string, number>();
  const readyQueue = new ReadyQueue();

  for (const [taskId, dependencyIds] of dependencyIdsByTask) {
    unsatisfiedCounts.set(taskId, dependencyIds.length);

    if (dependencyIds.length === 0) {
      readyQueue.add(taskId);
    }
  }

  const topologicalOrder: string[] = [];

  while (!readyQueue.isEmpty) {
    const taskId = readyQueue.takeSmallest()!;
    topologicalOrder.push(taskId);

    for (const dependentId of dependentIdsByTask.get(taskId)!) {
      const unsatisfiedCount = unsatisfiedCounts.get(dependentId)! - 1;
      unsatisfiedCounts.set(dependentId, unsatisfiedCount);

      if (unsatisfiedCount === 0) {
        readyQueue.add(dependentId);
      }
    }
  }

  if (topologicalOrder.length < dependencyIdsByTask.size) {
    const orderedTaskIds = new Set(topologicalOrder);
    throw new DependencyCycleError(findCycle(dependencyIdsByTask, orderedTaskIds));
  }

  return topologicalOrder;
}

/**
 * Every task left out of the topological order depends on another left-out task,
 * so following those dependencies always ends up repeating a task: that is the cycle.
 */
function findCycle(
  dependencyIdsByTask: ReadonlyMap<string, readonly string[]>,
  orderedTaskIds: ReadonlySet<string>,
): string[] {
  const unorderedTaskIds = [...dependencyIdsByTask.keys()]
    .filter((taskId) => !orderedTaskIds.has(taskId))
    .sort();

  const path: string[] = [];
  const pathIndexes = new Map<string, number>();
  let currentTaskId = unorderedTaskIds[0]!;

  while (!pathIndexes.has(currentTaskId)) {
    pathIndexes.set(currentTaskId, path.length);
    path.push(currentTaskId);
    currentTaskId = dependencyIdsByTask
      .get(currentTaskId)!
      .find((dependencyId) => !orderedTaskIds.has(dependencyId))!;
  }

  return [...path.slice(pathIndexes.get(currentTaskId)), currentTaskId];
}
