import { CycleError, DuplicateTaskError, InvalidConfigError, UnknownDependencyError } from './errors.ts';
import type { TaskDefinition } from './types.ts';

export interface GraphNode {
  readonly id: string;
  /** Direct dependencies, de-duplicated, in first-declared order. */
  readonly dependsOn: readonly string[];
  /** Direct dependents, sorted lexicographically. */
  readonly dependents: readonly string[];
  readonly maxRetries: number;
  readonly delayMs: number;
  readonly run: TaskDefinition['run'];
}

export interface Graph {
  /** Nodes keyed by ID, in task definition order. */
  readonly nodes: ReadonlyMap<string, GraphNode>;
  /** Deterministic topological order (ties broken by smallest ID). */
  readonly order: readonly string[];
}

/**
 * Validates task definitions and builds an immutable graph. Throws, in this
 * precedence: InvalidConfigError (id, retry.maxRetries, retry.delayMs),
 * DuplicateTaskError, UnknownDependencyError, CycleError.
 */
export function buildGraph(tasks: readonly TaskDefinition[]): Graph {
  for (const task of tasks) {
    validateTask(task);
  }

  const nodes = createNodes(tasks);
  checkDependencies(nodes);

  const order = sortTopologically(nodes);

  return Object.freeze({ nodes, order });
}

function validateTask(task: TaskDefinition): void {
  const { id, retry } = task;

  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigError('id', id);
  }

  if (retry === undefined) {
    return;
  }

  if (!(Number.isInteger(retry.maxRetries) && retry.maxRetries >= 0)) {
    throw new InvalidConfigError('retry.maxRetries', retry.maxRetries, id);
  }

  const { delayMs } = retry;
  if (delayMs !== undefined && !(Number.isFinite(delayMs) && delayMs >= 0)) {
    throw new InvalidConfigError('retry.delayMs', delayMs, id);
  }
}

/** Builds nodes in definition order, rejecting duplicate IDs. */
function createNodes(tasks: readonly TaskDefinition[]): Map<string, GraphNode> {
  const dependentsById = new Map<string, string[]>();

  for (const task of tasks) {
    if (dependentsById.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    dependentsById.set(task.id, []);
  }

  const dependsOnById = new Map<string, string[]>();

  for (const task of tasks) {
    const dependsOn = [...new Set(task.dependsOn ?? [])];
    dependsOnById.set(task.id, dependsOn);

    for (const dependencyId of dependsOn) {
      dependentsById.get(dependencyId)?.push(task.id);
    }
  }

  const nodes = new Map<string, GraphNode>();

  for (const task of tasks) {
    const dependents = dependentsById.get(task.id) ?? [];
    dependents.sort(compareIds);

    nodes.set(
      task.id,
      Object.freeze({
        id: task.id,
        dependsOn: Object.freeze(dependsOnById.get(task.id) ?? []),
        dependents: Object.freeze(dependents),
        maxRetries: task.retry?.maxRetries ?? 0,
        delayMs: task.retry?.delayMs ?? 0,
        run: task.run,
      }),
    );
  }

  return nodes;
}

function checkDependencies(nodes: ReadonlyMap<string, GraphNode>): void {
  for (const node of nodes.values()) {
    for (const dependencyId of node.dependsOn) {
      if (!nodes.has(dependencyId)) {
        throw new UnknownDependencyError(node.id, dependencyId);
      }
    }
  }
}

/** Kahn's algorithm, always taking the smallest ready ID; throws CycleError if any node is left. */
function sortTopologically(nodes: ReadonlyMap<string, GraphNode>): readonly string[] {
  const pendingCounts = new Map<string, number>();
  const ready: string[] = [];

  for (const node of nodes.values()) {
    pendingCounts.set(node.id, node.dependsOn.length);

    if (node.dependsOn.length === 0) {
      ready.push(node.id);
    }
  }

  const order: string[] = [];

  while (ready.length > 0) {
    const id = takeSmallest(ready);
    order.push(id);

    for (const dependentId of nodes.get(id)?.dependents ?? []) {
      const remaining = (pendingCounts.get(dependentId) ?? 0) - 1;
      pendingCounts.set(dependentId, remaining);

      if (remaining === 0) {
        ready.push(dependentId);
      }
    }
  }

  if (order.length < nodes.size) {
    const sorted = new Set(order);
    const unsorted = new Set([...nodes.keys()].filter((id) => !sorted.has(id)));
    throw new CycleError(findCycle(nodes, unsorted));
  }

  return Object.freeze(order);
}

/** Removes and returns the smallest ID in a non-empty list. */
function takeSmallest(ids: string[]): string {
  let smallestIndex = 0;

  for (let index = 1; index < ids.length; index += 1) {
    if (compareIds(ids[index] as string, ids[smallestIndex] as string) < 0) {
      smallestIndex = index;
    }
  }

  return ids.splice(smallestIndex, 1)[0] as string;
}

/**
 * Walks from the smallest unsorted ID along its smallest unsorted dependency
 * until a node repeats. Every unsorted node has an unsorted dependency, so the
 * walk always closes a cycle, which is rotated to start at its smallest ID.
 */
function findCycle(nodes: ReadonlyMap<string, GraphNode>, unsorted: ReadonlySet<string>): string[] {
  const path: string[] = [];
  const positions = new Map<string, number>();
  let current = smallestOf([...unsorted]);

  while (!positions.has(current)) {
    positions.set(current, path.length);
    path.push(current);

    const dependsOn = nodes.get(current)?.dependsOn ?? [];
    current = smallestOf(dependsOn.filter((id) => unsorted.has(id)));
  }

  const loop = path.slice(positions.get(current));
  const start = loop.indexOf(smallestOf(loop));
  const rotated = [...loop.slice(start), ...loop.slice(0, start)];

  return [...rotated, rotated[0] as string];
}

function smallestOf(ids: readonly string[]): string {
  return [...ids].sort(compareIds)[0] as string;
}

function compareIds(left: string, right: string): number {
  if (left < right) {
    return -1;
  }

  if (left > right) {
    return 1;
  }

  return 0;
}
