import { ConfigurationError, CycleError, DuplicateTaskError, UnknownDependencyError } from './errors.ts';
import { ReadyQueue } from './ready-queue.ts';
import type { TaskDefinition } from './types.ts';

export interface TaskNode {
  id: string;
  run: TaskDefinition['run'];
  maxRetries: number;
  delayMs: number;
  dependencies: string[];
  dependents: string[];
}

export interface TaskGraph {
  nodes: Map<string, TaskNode>;
  topologicalOrder: string[];
}

// Snapshots the definitions, so later caller mutations cannot affect a run in progress.
export function buildTaskGraph(tasks: readonly TaskDefinition[]): TaskGraph {
  const nodes = new Map<string, TaskNode>();
  const declaredDependencies = new Map<string, Set<string>>();

  for (const task of tasks) {
    const { id, run, retry, dependencies = [] } = task;
    if (typeof id !== 'string' || id.trim() === '') {
      throw new ConfigurationError('taskId', `${JSON.stringify(id)} must be a non-empty string`);
    }
    if (nodes.has(id)) {
      throw new DuplicateTaskError(id);
    }

    const maxRetries = retry === undefined ? 0 : retry.maxRetries;
    const delayMs = retry?.delayMs === undefined ? 0 : retry.delayMs;
    if (!Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new ConfigurationError('retry.maxRetries', `task "${id}" has ${maxRetries}`);
    }
    if (!Number.isFinite(delayMs) || delayMs < 0) {
      throw new ConfigurationError('retry.delayMs', `task "${id}" has ${delayMs}`);
    }

    nodes.set(id, { id, run, maxRetries, delayMs, dependencies: [], dependents: [] });
    declaredDependencies.set(id, new Set(dependencies));
  }

  // Link edges in ID order so every traversal of the graph is deterministic.
  const sortedIds = [...nodes.keys()].sort();
  for (const id of sortedIds) {
    const node = nodes.get(id)!;
    node.dependencies = [...declaredDependencies.get(id)!].sort();
    for (const dependencyId of node.dependencies) {
      const dependency = nodes.get(dependencyId);
      if (dependency === undefined) {
        throw new UnknownDependencyError(id, dependencyId);
      }
      dependency.dependents.push(id);
    }
  }

  const topologicalOrder = sortTopologically(nodes);
  if (topologicalOrder.length < nodes.size) {
    throw new CycleError(findCycle(nodes, new Set(topologicalOrder)));
  }
  return { nodes, topologicalOrder };
}

function sortTopologically(nodes: Map<string, TaskNode>): string[] {
  const remainingCounts = new Map<string, number>();
  const readyQueue = new ReadyQueue();
  for (const node of nodes.values()) {
    remainingCounts.set(node.id, node.dependencies.length);
    if (node.dependencies.length === 0) {
      readyQueue.push(node.id);
    }
  }

  const order: string[] = [];
  while (readyQueue.size > 0) {
    const id = readyQueue.pop()!;
    order.push(id);
    for (const dependentId of nodes.get(id)!.dependents) {
      const remaining = remainingCounts.get(dependentId)! - 1;
      remainingCounts.set(dependentId, remaining);
      if (remaining === 0) {
        readyQueue.push(dependentId);
      }
    }
  }
  return order;
}

// Every unsorted task has an unsorted dependency, so following them must revisit a task.
function findCycle(nodes: Map<string, TaskNode>, sortedIds: Set<string>): string[] {
  const path: string[] = [];
  const pathPositions = new Map<string, number>();
  let currentId = [...nodes.keys()].sort().find((id) => !sortedIds.has(id))!;

  while (!pathPositions.has(currentId)) {
    pathPositions.set(currentId, path.length);
    path.push(currentId);
    currentId = nodes.get(currentId)!.dependencies.find((id) => !sortedIds.has(id))!;
  }
  return [...path.slice(pathPositions.get(currentId)), currentId];
}
