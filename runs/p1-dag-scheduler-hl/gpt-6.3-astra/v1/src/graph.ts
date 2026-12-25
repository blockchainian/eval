import { ReadyQueue } from './ready.ts';
import type { SchedulerOptions, Task } from './types.ts';

export class InvalidConfigError extends Error {
  readonly setting: string;

  constructor(setting: string) {
    super(`Invalid configuration: ${setting}`);
    this.name = 'InvalidConfigError';
    this.setting = setting;
  }
}

export class DuplicateTaskError extends Error {
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID: ${taskId}`);
    this.name = 'DuplicateTaskError';
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends Error {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Unknown dependency "${dependencyId}" of task "${taskId}"`);
    this.name = 'UnknownDependencyError';
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CycleError extends Error {
  readonly cycle: string[];

  constructor(cycle: string[]) {
    super(`Dependency cycle: ${cycle.join(' -> ')}`);
    this.name = 'CycleError';
    this.cycle = cycle;
  }
}

function validateOptions({ concurrency = Infinity, failureMode = 'fail-fast', signal }: SchedulerOptions) {
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new InvalidConfigError('concurrency');
  }
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigError('failureMode');
  }
  if (signal !== undefined && !(signal instanceof AbortSignal)) {
    throw new InvalidConfigError('signal');
  }
}

function validateTask(task: Task) {
  if (typeof task?.id !== 'string' || !task.id.trim()) {
    throw new InvalidConfigError('id');
  }
  if (typeof task.run !== 'function') {
    throw new InvalidConfigError('run');
  }
  if (task.deps !== undefined && !Array.isArray(task.deps)) {
    throw new InvalidConfigError('deps');
  }

  const retry = task.retry;
  if (retry === undefined) {
    return;
  }
  if (!retry || typeof retry !== 'object' || Array.isArray(retry)) {
    throw new InvalidConfigError('retry');
  }
  if (!Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry.maxRetries');
  }
  const { delayMs = 0 } = retry;
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new InvalidConfigError('retry.delayMs');
  }
}

function sortTasks(dependencies: Map<string, string[]>, dependents: Map<string, string[]>) {
  const remaining = new Map<string, number>();
  const ready = new ReadyQueue();
  for (const [id, deps] of dependencies) {
    remaining.set(id, deps.length);
    if (deps.length === 0) {
      ready.push(id);
    }
  }

  const order: string[] = [];
  for (let id = ready.pop(); id !== undefined; id = ready.pop()) {
    order.push(id);
    remaining.delete(id);
    for (const child of dependents.get(id)!) {
      const count = remaining.get(child)! - 1;
      remaining.set(child, count);
      if (count === 0) {
        ready.push(child);
      }
    }
  }

  // Each unsorted task still depends on another unsorted task.
  // Following those edges must repeat an ID, even through a long acyclic tail.
  if (remaining.size > 0) {
    const path = new Map<string, number>();
    let id = remaining.keys().next().value!;
    while (!path.has(id)) {
      path.set(id, path.size);
      id = dependencies.get(id)!.find(dep => remaining.has(dep))!;
    }
    const cycle = Array.from(path.keys()).slice(path.get(id));
    cycle.push(id);
    throw new CycleError(cycle);
  }
  return order;
}

export function prepareGraph(definitions: readonly Task[], options: SchedulerOptions) {
  validateOptions(options);
  const tasks = new Map<string, Task>();
  const dependencies = new Map<string, string[]>();
  const dependents = new Map<string, string[]>();

  for (const task of definitions) {
    validateTask(task);
    const id = task.id;
    if (tasks.has(id)) {
      throw new DuplicateTaskError(id);
    }
    // Snapshot dispatch settings while preserving the receiver of class methods.
    tasks.set(id, {
      id,
      retry: task.retry && { maxRetries: task.retry.maxRetries, delayMs: task.retry.delayMs },
      run: task.run.bind(task),
    });
    dependencies.set(id, Array.from(new Set(task.deps)));
    dependents.set(id, []);
  }

  for (const [id, deps] of dependencies) {
    for (const dep of deps) {
      const children = dependents.get(dep);
      if (!children) {
        throw new UnknownDependencyError(id, dep);
      }
      children.push(id);
    }
  }

  const order = sortTasks(dependencies, dependents);
  return { tasks, dependencies, dependents, order };
}
