import {
  DependencyCycleError,
  DuplicateTaskError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from './errors.ts';
import { TaskIdQueue } from './task-id-queue.ts';
import type { RetryPolicy, TaskContext, TaskDefinition } from './types.ts';

export interface TaskNode {
  readonly id: string;
  /** Direct dependencies without duplicates. */
  readonly dependencies: readonly string[];
  /** Tasks that directly depend on this one. */
  readonly dependents: readonly string[];
  readonly retry: Required<RetryPolicy>;
  readonly run: (context: TaskContext) => unknown;
}

/** Validated snapshot of task definitions. */
export interface TaskGraph {
  readonly nodes: ReadonlyMap<string, TaskNode>;
  readonly topologicalOrder: readonly string[];
}

interface MutableTaskNode extends TaskNode {
  readonly dependents: string[];
}

/** Validates the definitions and copies them into a graph, leaving the originals untouched. */
export function buildTaskGraph(definitions: Iterable<TaskDefinition>): TaskGraph {
  const nodes = new Map<string, MutableTaskNode>();
  for (const definition of definitions) {
    const node = createNode(definition);
    if (nodes.has(node.id)) {
      throw new DuplicateTaskError(node.id);
    }
    nodes.set(node.id, node);
  }

  linkDependents(nodes);

  return { nodes, topologicalOrder: sortTopologically(nodes) };
}

function createNode(definition: TaskDefinition): MutableTaskNode {
  const { id, dependencies = [], run } = definition;
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigurationError('id', 'a task ID must be a non-blank string');
  }
  if (!Array.isArray(dependencies)) {
    throw new InvalidConfigurationError('dependencies', 'must be an array of task IDs', id);
  }
  if (typeof run !== 'function') {
    throw new InvalidConfigurationError('run', 'must be a function', id);
  }

  return {
    id,
    dependencies: [...new Set<string>(dependencies)],
    dependents: [],
    retry: resolveRetryPolicy(definition),
    run: run.bind(definition),
  };
}

function resolveRetryPolicy({ id, retry }: TaskDefinition): Required<RetryPolicy> {
  if (retry === undefined) {
    return { maxRetries: 0, delayMs: 0 };
  }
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

function linkDependents(nodes: ReadonlyMap<string, MutableTaskNode>): void {
  for (const node of nodes.values()) {
    for (const dependencyId of node.dependencies) {
      const dependency = nodes.get(dependencyId);
      if (dependency === undefined) {
        throw new UnknownDependencyError(node.id, dependencyId);
      }
      dependency.dependents.push(node.id);
    }
  }
}

function sortTopologically(nodes: ReadonlyMap<string, TaskNode>): string[] {
  const unmetDependencyCounts = new Map<string, number>();
  const readyIds = new TaskIdQueue();
  for (const node of nodes.values()) {
    unmetDependencyCounts.set(node.id, node.dependencies.length);
    if (node.dependencies.length === 0) {
      readyIds.push(node.id);
    }
  }

  const order: string[] = [];
  for (let taskId = readyIds.pop(); taskId !== undefined; taskId = readyIds.pop()) {
    order.push(taskId);
    for (const dependentId of nodes.get(taskId)!.dependents) {
      const unmetCount = unmetDependencyCounts.get(dependentId)! - 1;
      unmetDependencyCounts.set(dependentId, unmetCount);
      if (unmetCount === 0) {
        readyIds.push(dependentId);
      }
    }
  }

  if (order.length < nodes.size) {
    throw new DependencyCycleError(findCycle(nodes, new Set(order)));
  }
  return order;
}

/**
 * Every unsorted task has an unsorted dependency, so following those
 * dependencies must eventually revisit a task, which closes a cycle.
 */
function findCycle(nodes: ReadonlyMap<string, TaskNode>, sortedIds: ReadonlySet<string>): string[] {
  const path: string[] = [];
  const pathIndexes = new Map<string, number>();
  let taskId = [...nodes.keys()].find((id) => !sortedIds.has(id))!;

  while (!pathIndexes.has(taskId)) {
    pathIndexes.set(taskId, path.length);
    path.push(taskId);
    taskId = nodes.get(taskId)!.dependencies.find((id) => !sortedIds.has(id))!;
  }

  return [...path.slice(pathIndexes.get(taskId)), taskId];
}
