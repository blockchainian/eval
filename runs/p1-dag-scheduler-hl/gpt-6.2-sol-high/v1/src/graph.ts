import type { FailureMode, SchedulerOptions, TaskDefinition } from './types.ts';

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

export interface GraphTask {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly dependents: GraphTask[];
  readonly run: TaskDefinition['run'];
  readonly maxRetries: number;
  readonly delayMs: number;
  remainingDependencies: number;
}

export interface TaskGraph {
  readonly tasks: ReadonlyMap<string, GraphTask>;
  readonly concurrency: number;
  readonly failureMode: FailureMode;
}

export function buildGraph(definitions: readonly TaskDefinition[], options: SchedulerOptions): TaskGraph {
  const { concurrency = Infinity, failureMode = 'fail-fast' } = options;

  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new GraphValidationError('invalid-configuration', 'Invalid concurrency: expected Infinity or a positive integer');
  }
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new GraphValidationError('invalid-configuration', 'Invalid failureMode: expected fail-fast or continue-on-error');
  }

  const tasks = new Map<string, GraphTask>();

  for (const { id, dependencies = [], run, retry } of definitions) {
    if (typeof id !== 'string' || id.trim() === '') {
      throw new GraphValidationError('invalid-configuration', 'Invalid task ID: expected a non-empty, non-whitespace string');
    }
    if (tasks.has(id)) {
      throw new GraphValidationError('duplicate-task', `Duplicate task ID ${JSON.stringify(id)}`);
    }
    if (typeof run !== 'function') {
      throw new GraphValidationError('invalid-configuration', `Invalid run function for task ${JSON.stringify(id)}`);
    }
    if (!Array.isArray(dependencies)) {
      throw new GraphValidationError('invalid-configuration', `Invalid dependencies for task ${JSON.stringify(id)}: expected an array`);
    }
    if (retry !== undefined && (retry === null || typeof retry !== 'object')) {
      throw new GraphValidationError('invalid-configuration', `Invalid retry policy for task ${JSON.stringify(id)}`);
    }

    const { maxRetries, delayMs = 0 } = retry ?? { maxRetries: 0 };
    if (!Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new GraphValidationError('invalid-configuration', `Invalid retry.maxRetries for task ${JSON.stringify(id)}: expected a non-negative integer`);
    }
    if (!Number.isFinite(delayMs) || delayMs < 0) {
      throw new GraphValidationError('invalid-configuration', `Invalid retry.delayMs for task ${JSON.stringify(id)}: expected a non-negative finite number`);
    }

    const uniqueDependencies = [...new Set<string>(dependencies)];
    tasks.set(id, {
      id,
      dependencies: uniqueDependencies,
      dependents: [],
      run,
      maxRetries,
      delayMs,
      remainingDependencies: uniqueDependencies.length,
    });
  }

  for (const task of tasks.values()) {
    for (const dependencyId of task.dependencies) {
      const dependency = tasks.get(dependencyId);
      if (!dependency) {
        throw new GraphValidationError('unknown-dependency', `Task ${JSON.stringify(task.id)} has unknown dependency ${JSON.stringify(dependencyId)}`);
      }

      dependency.dependents.push(task);
    }
  }

  checkCycles(tasks);
  return { tasks, concurrency, failureMode };
}

function checkCycles(tasks: ReadonlyMap<string, GraphTask>): void {
  const visited = new Set<string>();
  const positions = new Map<string, number>();

  for (const root of tasks.values()) {
    if (visited.has(root.id)) {
      continue;
    }

    const stack = [{ task: root, nextDependency: 0 }];
    visited.add(root.id);
    positions.set(root.id, 0);

    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;
      const dependencyId = frame.task.dependencies[frame.nextDependency];

      if (dependencyId === undefined) {
        positions.delete(frame.task.id);
        stack.pop();
        continue;
      }

      frame.nextDependency++;
      const position = positions.get(dependencyId);
      if (position !== undefined) {
        const cycle = stack.slice(position).map(({ task }) => task.id);
        cycle.push(dependencyId);
        throw new GraphValidationError('cycle', `Dependency cycle: ${cycle.map(id => JSON.stringify(id)).join(' -> ')}`, cycle);
      }

      if (!visited.has(dependencyId)) {
        positions.set(dependencyId, stack.length);
        visited.add(dependencyId);
        stack.push({ task: tasks.get(dependencyId)!, nextDependency: 0 });
      }
    }
  }
}

// A min-heap keeps dispatch and topological tie-breaking consistent.
export class ReadyQueue {
  readonly #tasks: GraphTask[] = [];

  constructor(tasks: Iterable<GraphTask>) {
    for (const task of tasks) {
      if (task.remainingDependencies === 0) {
        this.add(task);
      }
    }
  }

  add(task: GraphTask): void {
    const tasks = this.#tasks;
    let index = tasks.length;

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (tasks[parent]!.id <= task.id) {
        break;
      }

      tasks[index] = tasks[parent]!;
      index = parent;
    }

    tasks[index] = task;
  }

  take(): GraphTask | undefined {
    const tasks = this.#tasks;
    const first = tasks[0];
    const last = tasks.pop();
    if (tasks.length === 0) {
      return first;
    }

    let index = 0;
    while (index * 2 + 1 < tasks.length) {
      const left = index * 2 + 1;
      const right = left + 1;
      const child = right < tasks.length && tasks[right]!.id < tasks[left]!.id ? right : left;
      if (last!.id <= tasks[child]!.id) {
        break;
      }

      tasks[index] = tasks[child]!;
      index = child;
    }

    tasks[index] = last!;
    return first;
  }

  satisfyDependents(task: GraphTask): void {
    for (const dependent of task.dependents) {
      dependent.remainingDependencies--;
      if (dependent.remainingDependencies === 0) {
        this.add(dependent);
      }
    }
  }
}
