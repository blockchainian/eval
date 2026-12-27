import { DependencyCycleError, DuplicateTaskError, InvalidConfigurationError, UnknownDependencyError } from './errors.ts';
import { TaskIdQueue } from './task-id-queue.ts';
import type { TaskDefinition } from './types.ts';

export interface TaskNode {
  id: string;
  dependencyIds: readonly string[];
  dependentIds: string[];
  maxRetries: number;
  retryDelayMs: number;
  runTask: TaskDefinition['run'];
}

export interface TaskGraph {
  taskNodesById: ReadonlyMap<string, TaskNode>;
  topologicalTaskIds: string[];
}

/** Validates the definitions and snapshots them, so that later mutations do not affect the graph. */
export function buildTaskGraph(taskDefinitions: readonly TaskDefinition[]): TaskGraph {
  const taskNodesById = new Map<string, TaskNode>();

  for (const taskDefinition of taskDefinitions) {
    const taskNode = createTaskNode(taskDefinition);
    if (taskNodesById.has(taskNode.id)) {
      throw new DuplicateTaskError(taskNode.id);
    }
    taskNodesById.set(taskNode.id, taskNode);
  }

  for (const taskNode of taskNodesById.values()) {
    for (const dependencyId of taskNode.dependencyIds) {
      const dependencyNode = taskNodesById.get(dependencyId);
      if (!dependencyNode) {
        throw new UnknownDependencyError(taskNode.id, dependencyId);
      }
      dependencyNode.dependentIds.push(taskNode.id);
    }
  }

  return { taskNodesById, topologicalTaskIds: sortTaskIds(taskNodesById) };
}

function createTaskNode(taskDefinition: TaskDefinition): TaskNode {
  const { id, dependencyIds = [], retryPolicy = { maxRetries: 0 } } = taskDefinition;
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigurationError('taskId', `${JSON.stringify(id)} must be a non-empty string`);
  }

  const maxRetries = retryPolicy?.maxRetries;
  const retryDelayMs = retryPolicy?.delayMs === undefined ? 0 : retryPolicy.delayMs;
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigurationError('retryPolicy', `task "${id}" needs an integer maxRetries >= 0`);
  }
  if (!Number.isFinite(retryDelayMs) || retryDelayMs < 0) {
    throw new InvalidConfigurationError('retryPolicy', `task "${id}" needs a finite delayMs >= 0`);
  }

  return {
    id,
    dependencyIds: [...new Set(dependencyIds)],
    dependentIds: [],
    maxRetries,
    retryDelayMs,
    runTask: taskDefinition.run.bind(taskDefinition),
  };
}

function sortTaskIds(taskNodesById: ReadonlyMap<string, TaskNode>): string[] {
  const pendingDependencyCountByTaskId = new Map<string, number>();
  const readyQueue = new TaskIdQueue();
  for (const taskNode of taskNodesById.values()) {
    pendingDependencyCountByTaskId.set(taskNode.id, taskNode.dependencyIds.length);
    if (taskNode.dependencyIds.length === 0) {
      readyQueue.push(taskNode.id);
    }
  }

  const sortedTaskIds: string[] = [];
  let taskId: string | undefined;
  while ((taskId = readyQueue.pop()) !== undefined) {
    sortedTaskIds.push(taskId);
    for (const dependentId of taskNodesById.get(taskId)!.dependentIds) {
      const pendingCount = pendingDependencyCountByTaskId.get(dependentId)! - 1;
      pendingDependencyCountByTaskId.set(dependentId, pendingCount);
      if (pendingCount === 0) {
        readyQueue.push(dependentId);
      }
    }
  }

  if (sortedTaskIds.length < taskNodesById.size) {
    throw new DependencyCycleError(findCycle(taskNodesById, pendingDependencyCountByTaskId));
  }
  return sortedTaskIds;
}

// Every unsorted task has an unsorted dependency, so following them must eventually repeat a task.
function findCycle(
  taskNodesById: ReadonlyMap<string, TaskNode>,
  pendingDependencyCountByTaskId: ReadonlyMap<string, number>,
): string[] {
  const isUnsorted = (taskId: string) => pendingDependencyCountByTaskId.get(taskId)! > 0;
  const walkedTaskIds: string[] = [];
  const walkIdxByTaskId = new Map<string, number>();

  let taskId = [...taskNodesById.keys()].filter(isUnsorted).sort()[0]!;
  while (!walkIdxByTaskId.has(taskId)) {
    walkIdxByTaskId.set(taskId, walkedTaskIds.length);
    walkedTaskIds.push(taskId);
    taskId = taskNodesById.get(taskId)!.dependencyIds.find(isUnsorted)!;
  }

  return [...walkedTaskIds.slice(walkIdxByTaskId.get(taskId)), taskId];
}
