import { ReadyQueue } from './ready-queue.ts';
import type { SchedulerOptions, Task } from './types.ts';

type ValidationCode = 'invalid-configuration' | 'duplicate-task' | 'unknown-dependency' | 'cycle';

export class GraphValidationError extends Error {
  readonly code: ValidationCode;
  readonly cycle?: readonly string[];

  constructor(code: ValidationCode, message: string, cycle?: readonly string[]) {
    super(message);
    this.name = 'GraphValidationError';
    this.code = code;
    this.cycle = cycle;
  }
}

interface GraphTask {
  readonly dependencies: readonly string[];
  readonly dependents: string[];
  readonly maxRetries: number;
  readonly delayMs: number;
  readonly run: Task['run'];
}

function invalid(setting: string, taskId?: string): never {
  const location = taskId === undefined ? '' : ` for task ${JSON.stringify(taskId)}`;
  throw new GraphValidationError('invalid-configuration', `Invalid ${setting}${location}`);
}

function findCycle(nodes: ReadonlyMap<string, GraphTask>, remaining: ReadonlyMap<string, number>): never {
  const visited = new Set<string>();
  const positions = new Map<string, number>();
  const path: { id: string; next: number }[] = [];

  for (const root of [...nodes.keys()].sort()) {
    if (remaining.get(root) === 0 || visited.has(root)) {
      continue;
    }

    positions.set(root, 0);
    path.push({ id: root, next: 0 });
    while (path.length > 0) {
      const frame = path[path.length - 1]!;
      const dependency = nodes.get(frame.id)!.dependencies[frame.next++];
      if (dependency === undefined) {
        positions.delete(frame.id);
        visited.add(frame.id);
        path.pop();
        continue;
      }
      if (remaining.get(dependency) === 0 || visited.has(dependency)) {
        continue;
      }

      const start = positions.get(dependency);
      if (start !== undefined) {
        const cycle = path.slice(start).map(({ id }) => id);
        cycle.push(dependency);
        throw new GraphValidationError('cycle', `Dependency cycle: ${JSON.stringify(cycle)}`, cycle);
      }
      positions.set(dependency, path.length);
      path.push({ id: dependency, next: 0 });
    }
  }

  throw new Error('Expected a cycle in the remaining task graph');
}

export function buildGraph(tasks: readonly Task[], options: SchedulerOptions) {
  const { concurrency = Infinity, failureMode = 'fail-fast' } = options;
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    invalid('concurrency');
  }
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    invalid('failure mode');
  }

  const nodes = new Map<string, GraphTask>();
  for (const task of tasks) {
    const { id, run, retry, dependencies = [] } = task;
    if (typeof id !== 'string' || id.trim().length === 0) {
      invalid('task ID');
    }
    if (nodes.has(id)) {
      throw new GraphValidationError('duplicate-task', `Duplicate task ID ${JSON.stringify(id)}`);
    }
    if (typeof run !== 'function') {
      invalid('task function', id);
    }
    if (retry !== undefined && (retry === null || typeof retry !== 'object')) {
      invalid('retry policy', id);
    }
    const maxRetries = retry === undefined ? 0 : retry.maxRetries;
    const { delayMs = 0 } = retry ?? {};
    if (!Number.isInteger(maxRetries) || maxRetries < 0) {
      invalid('retry policy maxRetries', id);
    }
    if (!Number.isFinite(delayMs) || delayMs < 0) {
      invalid('retry policy delayMs', id);
    }

    nodes.set(id, { dependencies: [...new Set(dependencies)], dependents: [], maxRetries, delayMs, run });
  }

  const remaining = new Map<string, number>();
  const ready = new ReadyQueue();
  for (const [id, node] of nodes) {
    remaining.set(id, node.dependencies.length);
    if (node.dependencies.length === 0) {
      ready.push(id);
    }
    for (const dependency of node.dependencies) {
      const parent = nodes.get(dependency);
      if (parent === undefined) {
        throw new GraphValidationError(
          'unknown-dependency',
          `Task ${JSON.stringify(id)} has unknown dependency ${JSON.stringify(dependency)}`,
        );
      }
      parent.dependents.push(id);
    }
  }

  const order: string[] = [];
  for (let id = ready.pop(); id !== undefined; id = ready.pop()) {
    order.push(id);
    for (const dependent of nodes.get(id)!.dependents) {
      const count = remaining.get(dependent)! - 1;
      remaining.set(dependent, count);
      if (count === 0) {
        ready.push(dependent);
      }
    }
  }
  if (order.length !== nodes.size) {
    findCycle(nodes, remaining);
  }

  return { nodes, order, concurrency, failureMode };
}

/** Validate the graph and return its lexicographically tie-broken topological order. */
export function validateGraph(tasks: readonly Task[], options: SchedulerOptions = {}): readonly string[] {
  return buildGraph(tasks, options).order;
}
