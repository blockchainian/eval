import {
  DependencyCycleError,
  DuplicateTaskError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from './errors.ts';
import { LexicographicQueue } from './lexicographic-queue.ts';
import type { TaskDefinition } from './types.ts';

export interface GraphNode {
  readonly id: string;
  /** Direct dependencies, without duplicates. */
  readonly dependencies: readonly string[];
  /** Tasks that directly depend on this one. */
  readonly dependents: readonly string[];
  readonly maxRetries: number;
  readonly retryDelayMs: number;
  readonly run: TaskDefinition['run'];
}

/** A validated, acyclic task graph. */
export class TaskGraph {
  /** Every task ID after its dependencies, smallest ID first among ties. */
  readonly topologicalOrder: readonly string[];
  readonly #nodes: ReadonlyMap<string, GraphNode>;

  /** Throws a `GraphValidationError` when the tasks do not form a valid graph. */
  constructor(tasks: readonly TaskDefinition[]) {
    for (const task of tasks) {
      validateTaskConfiguration(task);
    }

    this.#nodes = buildNodes(tasks);
    this.topologicalOrder = sortTopologically(this.#nodes);
  }

  getNode(id: string): GraphNode {
    const node = this.#nodes.get(id);

    if (node === undefined) {
      throw new Error(`Task "${id}" is not in the graph`);
    }

    return node;
  }
}

function validateTaskConfiguration({ id, run, retry }: TaskDefinition): void {
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigurationError('task.id', 'must be a non-blank string');
  }

  if (typeof run !== 'function') {
    throw new InvalidConfigurationError('task.run', `must be a function in task "${id}"`);
  }

  if (retry === undefined) {
    return;
  }

  // Untyped callers may pass null, which is reported as a missing `maxRetries`.
  const maxRetries = retry?.maxRetries;
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigurationError('task.retry.maxRetries', `must be an integer >= 0 in task "${id}"`);
  }

  const { delayMs = 0 } = retry;
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new InvalidConfigurationError('task.retry.delayMs', `must be a finite number >= 0 in task "${id}"`);
  }
}

function buildNodes(tasks: readonly TaskDefinition[]): Map<string, GraphNode> {
  const nodes = new Map<string, GraphNode & { readonly dependents: string[] }>();

  for (const { id, dependencies, retry, run } of tasks) {
    if (nodes.has(id)) {
      throw new DuplicateTaskError(id);
    }

    nodes.set(id, {
      id,
      dependencies: [...new Set(dependencies)],
      dependents: [],
      maxRetries: retry?.maxRetries ?? 0,
      retryDelayMs: retry?.delayMs ?? 0,
      run,
    });
  }

  for (const { id, dependencies } of nodes.values()) {
    for (const dependencyId of dependencies) {
      const dependency = nodes.get(dependencyId);

      if (dependency === undefined) {
        throw new UnknownDependencyError(id, dependencyId);
      }

      dependency.dependents.push(id);
    }
  }

  return nodes;
}

/** Kahn's algorithm; throws a `DependencyCycleError` when some tasks can never become ready. */
function sortTopologically(nodes: ReadonlyMap<string, GraphNode>): string[] {
  const topologicalOrder: string[] = [];
  const pendingDependencyCounts = new Map<string, number>();
  const readyIds = new LexicographicQueue();

  for (const { id, dependencies } of nodes.values()) {
    pendingDependencyCounts.set(id, dependencies.length);

    if (dependencies.length === 0) {
      readyIds.push(id);
    }
  }

  while (readyIds.size > 0) {
    const id = readyIds.pop()!;
    topologicalOrder.push(id);
    pendingDependencyCounts.delete(id);

    for (const dependentId of nodes.get(id)!.dependents) {
      const pendingCount = pendingDependencyCounts.get(dependentId)! - 1;
      pendingDependencyCounts.set(dependentId, pendingCount);

      if (pendingCount === 0) {
        readyIds.push(dependentId);
      }
    }
  }

  if (pendingDependencyCounts.size > 0) {
    const unresolvedIds = new Set(pendingDependencyCounts.keys());
    throw new DependencyCycleError(findCycle(nodes, unresolvedIds));
  }

  return topologicalOrder;
}

/**
 * Every unresolved task has an unresolved dependency, so following those
 * dependencies must revisit a task, and the path between both visits is a cycle.
 */
function findCycle(nodes: ReadonlyMap<string, GraphNode>, unresolvedIds: ReadonlySet<string>): string[] {
  const path: string[] = [];
  const pathIndexes = new Map<string, number>();
  let currentId: string = unresolvedIds.values().next().value!;

  while (!pathIndexes.has(currentId)) {
    pathIndexes.set(currentId, path.length);
    path.push(currentId);
    currentId = nodes.get(currentId)!.dependencies.find((id) => unresolvedIds.has(id))!;
  }

  return [...path.slice(pathIndexes.get(currentId)), currentId];
}
