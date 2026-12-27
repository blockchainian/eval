import type { SchedulerOptions, Task } from './types.ts';

type ValidationCode = 'invalid-config' | 'duplicate-id' | 'unknown-dependency' | 'cycle';

export class ValidationError extends Error {
  readonly code: ValidationCode;
  readonly cycle?: string[];

  constructor(code: ValidationCode, message: string, cycle?: string[]) {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
    this.cycle = cycle;
  }
}

export interface GraphNode {
  task: Task;
  dependencies: string[];
  dependents: string[];
}

type Graph = Map<string, GraphNode>;

function validateOptions({ concurrency = Infinity, failureMode = 'fail-fast' }: SchedulerOptions) {
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new ValidationError('invalid-config', 'concurrency must be a positive integer or Infinity');
  }
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new ValidationError('invalid-config', 'failureMode must be fail-fast or continue-on-error');
  }
}

function validateTask({ id, run, retry, dependencies }: Task) {
  if (typeof id !== 'string' || id.trim() === '') {
    throw new ValidationError('invalid-config', 'Task id must be a non-blank string');
  }
  if (typeof run !== 'function') {
    throw new ValidationError('invalid-config', `Task "${id}" must have a run function`);
  }
  if (dependencies !== undefined && !Array.isArray(dependencies)) {
    throw new ValidationError('invalid-config', `Task "${id}" dependencies must be an array`);
  }
  if (retry === undefined) {
    return;
  }
  if (!Number.isInteger(retry?.maxRetries) || retry.maxRetries < 0) {
    throw new ValidationError('invalid-config', `Invalid retry.maxRetries for task "${id}"`);
  }
  const { delayMs = 0 } = retry;
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new ValidationError('invalid-config', `Invalid retry.delayMs for task "${id}"`);
  }
}

export function buildGraph(tasks: readonly Task[], options: SchedulerOptions): Graph {
  validateOptions(options);
  const graph: Graph = new Map();
  for (const task of tasks) {
    validateTask(task);
    if (graph.has(task.id)) {
      throw new ValidationError('duplicate-id', `Duplicate task id "${task.id}"`);
    }
    const { id, run, retry } = task;
    graph.set(id, {
      task: { id, run, retry: retry && { maxRetries: retry.maxRetries, delayMs: retry.delayMs } },
      dependencies: [...new Set(task.dependencies)],
      dependents: [],
    });
  }

  for (const [id, node] of graph) {
    for (const dependency of node.dependencies) {
      const parent = graph.get(dependency);
      if (!parent) {
        throw new ValidationError('unknown-dependency', `Task "${id}" has unknown dependency "${dependency}"`);
      }
      parent.dependents.push(id);
    }
  }

  checkCycles(graph);
  return graph;
}

function checkCycles(graph: Graph) {
  const visited = new Set<string>();
  const path: string[] = [];
  const nextDependency = new Map<string, number>();
  for (const id of graph.keys()) {
    if (visited.has(id)) {
      continue;
    }
    path.push(id);
    while (path.length > 0) {
      const current = path[path.length - 1]!;
      const index = nextDependency.get(current) ?? 0;
      const dependency = graph.get(current)!.dependencies[index];
      if (dependency === undefined) {
        visited.add(current);
        nextDependency.delete(current);
        path.pop();
        continue;
      }

      nextDependency.set(current, index + 1);
      if (nextDependency.has(dependency)) {
        const cycle = path.slice(path.indexOf(dependency));
        cycle.push(dependency);
        throw new ValidationError('cycle', `Dependency cycle: ${cycle.join(' -> ')}`, cycle);
      }
      if (!visited.has(dependency)) {
        path.push(dependency);
      }
    }
  }
}

export class ReadyQueue {
  private readonly graph: Graph;
  private readonly remaining = new Map<string, number>();
  private readonly heap: string[] = [];

  constructor(graph: Graph) {
    this.graph = graph;
    for (const [id, node] of graph) {
      if (node.dependencies.length === 0) {
        this.push(id);
      } else {
        this.remaining.set(id, node.dependencies.length);
      }
    }
  }

  release(taskId: string): void {
    for (const dependent of this.graph.get(taskId)!.dependents) {
      const count = this.remaining.get(dependent)! - 1;
      this.remaining.set(dependent, count);
      if (count === 0) {
        this.push(dependent);
      }
    }
  }

  private push(id: string): void {
    let index = this.heap.length;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.heap[parent]! <= id) {
        break;
      }
      this.heap[index] = this.heap[parent]!;
      index = parent;
    }
    this.heap[index] = id;
  }

  pop(): string | undefined {
    const first = this.heap[0];
    const last = this.heap.pop();
    if (last === undefined || this.heap.length === 0) {
      return first;
    }

    let index = 0;
    while (2 * index + 1 < this.heap.length) {
      const left = 2 * index + 1;
      const right = left + 1;
      const child = right < this.heap.length && this.heap[right]! < this.heap[left]! ? right : left;
      if (last <= this.heap[child]!) {
        break;
      }
      this.heap[index] = this.heap[child]!;
      index = child;
    }
    this.heap[index] = last;
    return first;
  }
}

export function topologicalOrder(graph: Graph): string[] {
  const ready = new ReadyQueue(graph);
  const order: string[] = [];
  let id = ready.pop();
  while (id !== undefined) {
    order.push(id);
    ready.release(id);
    id = ready.pop();
  }
  return order;
}
