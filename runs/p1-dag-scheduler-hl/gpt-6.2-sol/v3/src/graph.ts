import { ReadyQueue } from './ready-queue.ts';
import type { FailureMode, SchedulerOptions, TaskDefinition } from './types.ts';

export class InvalidConfigurationError extends Error {
  readonly setting: string;

  constructor(setting: string, detail: string) {
    super(`Invalid ${setting}: ${detail}`);
    this.name = 'InvalidConfigurationError';
    this.setting = setting;
  }
}

export class DuplicateTaskError extends Error {
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID ${JSON.stringify(taskId)}`);
    this.name = 'DuplicateTaskError';
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends Error {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task ${JSON.stringify(taskId)} has unknown dependency ${JSON.stringify(dependencyId)}`);
    this.name = 'UnknownDependencyError';
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class DependencyCycleError extends Error {
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle: ${cycle.map(id => JSON.stringify(id)).join(' -> ')}`);
    this.name = 'DependencyCycleError';
    this.cycle = cycle;
  }
}

export interface GraphTask {
  id: string;
  definition: TaskDefinition;
  dependencies: string[];
  dependents: string[];
  retries: number;
  delayMs: number;
}

export interface TaskGraph {
  tasks: Map<string, GraphTask>;
  order: string[];
  concurrency: number;
  failureMode: FailureMode;
}

export function prepareGraph(definitions: readonly TaskDefinition[], options: SchedulerOptions): TaskGraph {
  const { concurrency = Infinity, failureMode = 'fail-fast' } = options;
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new InvalidConfigurationError('concurrency', 'expected Infinity or a positive integer');
  }
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigurationError('failureMode', 'expected fail-fast or continue-on-error');
  }

  const tasks = new Map<string, GraphTask>();
  for (const definition of definitions) {
    const { id, dependencies = [], retry } = definition;
    if (typeof id !== 'string' || id.trim() === '') {
      throw new InvalidConfigurationError('task ID', 'expected a non-empty string');
    }
    if (tasks.has(id)) {
      throw new DuplicateTaskError(id);
    }
    const retries = retry === undefined ? 0 : retry?.retries;
    const { delayMs = 0 } = retry ?? {};
    if (retries === undefined || !Number.isInteger(retries) || retries < 0) {
      throw new InvalidConfigurationError('retry.retries', `expected a non-negative integer for task ${JSON.stringify(id)}`);
    }
    if (!Number.isFinite(delayMs) || delayMs < 0) {
      throw new InvalidConfigurationError('retry.delayMs', `expected a finite non-negative delay for task ${JSON.stringify(id)}`);
    }
    tasks.set(id, { id, definition, dependencies: [...new Set(dependencies)], dependents: [], retries, delayMs });
  }

  const ready = new ReadyQueue();
  const remaining = new Map<string, number>();
  for (const task of tasks.values()) {
    remaining.set(task.id, task.dependencies.length);
    if (task.dependencies.length === 0) {
      ready.add(task.id);
    }
    for (const dependencyId of task.dependencies) {
      const dependency = tasks.get(dependencyId);
      if (!dependency) {
        throw new UnknownDependencyError(task.id, dependencyId);
      }
      dependency.dependents.push(task.id);
    }
  }

  const order: string[] = [];
  for (let id = ready.take(); id !== undefined; id = ready.take()) {
    order.push(id);
    for (const dependentId of tasks.get(id)!.dependents) {
      const count = remaining.get(dependentId)! - 1;
      remaining.set(dependentId, count);
      if (count === 0) {
        ready.add(dependentId);
      }
    }
  }
  if (order.length !== tasks.size) {
    throw new DependencyCycleError(findCycle(tasks, remaining));
  }
  return { tasks, order, concurrency, failureMode };
}

function findCycle(tasks: Map<string, GraphTask>, remaining: Map<string, number>): string[] {
  const finished = new Set<string>();
  const pathIndexes = new Map<string, number>();
  const path: { id: string; nextDependency: number }[] = [];

  for (const id of tasks.keys()) {
    if (remaining.get(id) === 0 || finished.has(id)) {
      continue;
    }
    pathIndexes.set(id, 0);
    path.push({ id, nextDependency: 0 });
    while (path.length > 0) {
      const frame = path[path.length - 1]!;
      const dependency = tasks.get(frame.id)!.dependencies[frame.nextDependency++];
      if (dependency === undefined) {
        finished.add(frame.id);
        pathIndexes.delete(frame.id);
        path.pop();
        continue;
      }
      if (remaining.get(dependency) === 0 || finished.has(dependency)) {
        continue;
      }
      const cycleStart = pathIndexes.get(dependency);
      if (cycleStart !== undefined) {
        return [...path.slice(cycleStart).map(entry => entry.id), dependency];
      }
      pathIndexes.set(dependency, path.length);
      path.push({ id: dependency, nextDependency: 0 });
    }
  }
  throw new Error('The remaining graph must contain a cycle');
}

export function validateGraph(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}): void {
  prepareGraph(tasks, options);
}

export function topologicalOrder(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}): string[] {
  return prepareGraph(tasks, options).order;
}
