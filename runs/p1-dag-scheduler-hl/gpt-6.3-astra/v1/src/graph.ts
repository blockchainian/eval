import type { SchedulerOptions, Task } from './types.ts';

type ValidationCode = 'INVALID_CONFIG' | 'DUPLICATE_ID' | 'UNKNOWN_DEPENDENCY' | 'CYCLE';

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

// A min-heap keeps the next ID available as tasks become ready.
class ReadyQueue {
  readonly #ids: string[] = [];

  add(id: string): void {
    const ids = this.#ids;
    let index = ids.length;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (ids[parent]! <= id) {
        break;
      }
      ids[index] = ids[parent]!;
      index = parent;
    }
    ids[index] = id;
  }

  take(): string | undefined {
    const ids = this.#ids;
    const first = ids[0];
    const last = ids.pop();
    if (last === undefined || ids.length === 0) {
      return first;
    }

    let index = 0;
    while (2 * index + 1 < ids.length) {
      let child = 2 * index + 1;
      if (child + 1 < ids.length && ids[child + 1]! < ids[child]!) {
        child++;
      }
      if (last <= ids[child]!) {
        break;
      }
      ids[index] = ids[child]!;
      index = child;
    }
    ids[index] = last;
    return first;
  }
}

function validateOptions({ concurrency = Infinity, failureMode = 'fail-fast' }: SchedulerOptions) {
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new ValidationError('INVALID_CONFIG', 'Invalid concurrency');
  }
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new ValidationError('INVALID_CONFIG', 'Invalid failureMode');
  }
}

function validateTask({ id, retry, run, dependencies }: Task) {
  if (typeof id !== 'string' || !id.trim()) {
    throw new ValidationError('INVALID_CONFIG', 'Invalid task ID');
  }
  if (typeof run !== 'function') {
    throw new ValidationError('INVALID_CONFIG', `Invalid run function for task "${id}"`);
  }
  if (dependencies !== undefined && !Array.isArray(dependencies)) {
    throw new ValidationError('INVALID_CONFIG', `Invalid dependencies for task "${id}"`);
  }

  if (retry === undefined) {
    return;
  }
  if (!retry || !Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new ValidationError('INVALID_CONFIG', `Invalid retry.maxRetries for task "${id}"`);
  }
  const { delayMs = 0 } = retry;
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new ValidationError('INVALID_CONFIG', `Invalid retry.delayMs for task "${id}"`);
  }
}

function findCycle(remaining: Map<string, number>, dependencies: Map<string, string[]>) {
  // Every unresolved task still has an unresolved dependency. Follow these
  // edges until an ID repeats, discarding any path leading into the cycle.
  const positions = new Map<string, number>();
  const path: string[] = [];
  let id = remaining.keys().next().value!;
  while (!positions.has(id)) {
    positions.set(id, path.length);
    path.push(id);
    id = dependencies.get(id)!.find(dep => remaining.has(dep))!;
  }
  return [...path.slice(positions.get(id)), id];
}

export class DispatchQueue {
  readonly pending = new Map<string, number>();
  readonly #ready = new ReadyQueue();
  readonly #dependents: Map<string, string[]>;

  constructor(dependencies: Map<string, string[]>, dependents: Map<string, string[]>) {
    this.#dependents = dependents;
    for (const [id, deps] of dependencies) {
      this.pending.set(id, deps.length);
      if (deps.length === 0) {
        this.#ready.add(id);
      }
    }
  }

  take() {
    const id = this.#ready.take();
    if (id !== undefined) {
      this.pending.delete(id);
    }
    return id;
  }

  release(id: string) {
    for (const child of this.#dependents.get(id)!) {
      const count = this.pending.get(child);
      if (count === undefined) {
        continue;
      }
      this.pending.set(child, count - 1);
      if (count === 1) {
        this.#ready.add(child);
      }
    }
  }
}

function sortTasks(dependencies: Map<string, string[]>, dependents: Map<string, string[]>) {
  const queue = new DispatchQueue(dependencies, dependents);
  const order: string[] = [];
  for (let id = queue.take(); id !== undefined; id = queue.take()) {
    order.push(id);
    queue.release(id);
  }

  if (queue.pending.size > 0) {
    const cycle = findCycle(queue.pending, dependencies);
    throw new ValidationError('CYCLE', `Dependency cycle: ${cycle.join(' -> ')}`, cycle);
  }
  return order;
}

export function buildGraph(definitions: readonly Task[], options: SchedulerOptions = {}) {
  validateOptions(options);

  const tasks = new Map<string, Task>();
  const dependencies = new Map<string, string[]>();
  const dependents = new Map<string, string[]>();
  for (const task of definitions) {
    validateTask(task);
    const { id } = task;
    if (tasks.has(id)) {
      throw new ValidationError('DUPLICATE_ID', `Duplicate task ID "${id}"`);
    }
    tasks.set(id, task);
    dependencies.set(id, [...new Set(task.dependencies)]);
    dependents.set(id, []);
  }

  for (const [id, deps] of dependencies) {
    for (const dep of deps) {
      const children = dependents.get(dep);
      if (!children) {
        throw new ValidationError('UNKNOWN_DEPENDENCY', `Task "${id}" has unknown dependency "${dep}"`);
      }
      children.push(id);
    }
  }

  const order = sortTasks(dependencies, dependents);
  return { tasks, dependencies, dependents, order };
}
