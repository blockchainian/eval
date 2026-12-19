import { ReadyQueue } from './ready-queue.ts';
import type { SchedulerOptions, TaskDefinition } from './types.ts';

export type ValidationIssue =
  | { readonly code: 'invalid-configuration'; readonly setting: string; readonly taskId?: string }
  | { readonly code: 'duplicate-task'; readonly taskId: string }
  | { readonly code: 'unknown-dependency'; readonly taskId: string; readonly dependencyId: string }
  | { readonly code: 'dependency-cycle'; readonly cycle: readonly string[] };

export class GraphValidationError extends Error {
  readonly issue: ValidationIssue;

  constructor(issue: ValidationIssue) {
    super(formatIssue(issue));
    this.name = 'GraphValidationError';
    this.issue = issue;
  }
}

function formatIssue(issue: ValidationIssue): string {
  switch (issue.code) {
    case 'invalid-configuration':
      return `Invalid ${issue.setting}${issue.taskId === undefined ? '' : ` for task ${JSON.stringify(issue.taskId)}`}`;
    case 'duplicate-task':
      return `Duplicate task ID ${JSON.stringify(issue.taskId)}`;
    case 'unknown-dependency':
      return `Task ${JSON.stringify(issue.taskId)} has unknown dependency ${JSON.stringify(issue.dependencyId)}`;
    case 'dependency-cycle':
      return `Dependency cycle: ${JSON.stringify(issue.cycle)}`;
  }
}

export interface GraphTask {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly dependents: string[];
  readonly maxRetries: number;
  readonly delayMs: number;
  readonly run: TaskDefinition['run'];
}

function invalid(setting: string, taskId?: string): never {
  throw new GraphValidationError({ code: 'invalid-configuration', setting, taskId });
}

export function prepareGraph(definitions: readonly TaskDefinition[], options: SchedulerOptions) {
  const { concurrency = Infinity, failureMode = 'fail-fast' } = options;
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    invalid('concurrency');
  }
  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    invalid('failureMode');
  }

  const tasks = new Map<string, GraphTask>();
  for (const { id, dependencies, retry, run } of definitions) {
    if (typeof id !== 'string') {
      invalid('task ID');
    }
    if (id.trim() === '') {
      invalid('task ID', id);
    }
    if (tasks.has(id)) {
      throw new GraphValidationError({ code: 'duplicate-task', taskId: id });
    }
    if (typeof run !== 'function') {
      invalid('run', id);
    }

    const { maxRetries, delayMs = 0 } = retry === undefined ? { maxRetries: 0 } : (retry ?? {});
    if (typeof maxRetries !== 'number' || !Number.isInteger(maxRetries) || maxRetries < 0) {
      invalid('retry.maxRetries', id);
    }
    if (!Number.isFinite(delayMs) || delayMs < 0) {
      invalid('retry.delayMs', id);
    }

    tasks.set(id, { id, dependencies: [...new Set(dependencies)], dependents: [], maxRetries, delayMs, run });
  }

  for (const task of tasks.values()) {
    for (const dependencyId of task.dependencies) {
      const dependency = tasks.get(dependencyId);
      if (dependency === undefined) {
        throw new GraphValidationError({ code: 'unknown-dependency', taskId: task.id, dependencyId });
      }
      dependency.dependents.push(task.id);
    }
  }

  const order = sortGraph(tasks);
  return { tasks, order, concurrency, failureMode };
}

function sortGraph(tasks: ReadonlyMap<string, GraphTask>): string[] {
  const remaining = new Map<string, number>();
  const ready = new ReadyQueue();
  for (const { id, dependencies } of tasks.values()) {
    remaining.set(id, dependencies.length);
    if (dependencies.length === 0) {
      ready.add(id);
    }
  }

  const order: string[] = [];
  for (let id = ready.take(); id !== undefined; id = ready.take()) {
    order.push(id);
    remaining.delete(id);
    for (const dependent of tasks.get(id)!.dependents) {
      const count = remaining.get(dependent)! - 1;
      remaining.set(dependent, count);
      if (count === 0) {
        ready.add(dependent);
      }
    }
  }

  if (remaining.size > 0) {
    // Every remaining task has a remaining dependency, so following edges must revisit a task.
    const path: string[] = [];
    const positions = new Map<string, number>();
    let id = remaining.keys().next().value!;
    while (!positions.has(id)) {
      positions.set(id, path.length);
      path.push(id);
      id = tasks.get(id)!.dependencies.find((dependency) => remaining.has(dependency))!;
    }
    throw new GraphValidationError({ code: 'dependency-cycle', cycle: [...path.slice(positions.get(id)), id] });
  }
  return order;
}

/** Validate the graph and options, then return the lexicographically tie-broken order. */
export function topologicalOrder(tasks: readonly TaskDefinition[], options: SchedulerOptions = {}): string[] {
  return prepareGraph(tasks, options).order;
}
