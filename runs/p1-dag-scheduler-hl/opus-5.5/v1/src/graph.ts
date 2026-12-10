import { CycleError, DuplicateTaskError, InvalidConfigError, UnknownDependencyError } from './errors.ts';
import type { CompiledGraph, CompiledTask, FailureMode, SchedulerConfig, TaskFunction } from './types.ts';

interface NormalizedTask {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly maxRetries: number;
  readonly delayMs: number;
  readonly run: TaskFunction;
}

function compareIds(a: string, b: string): number {
  if (a < b) {
    return -1;
  }

  if (a > b) {
    return 1;
  }

  return 0;
}

function validateTask(task: unknown): NormalizedTask {
  if (typeof task !== 'object' || task === null) {
    throw new InvalidConfigError('tasks', 'Every task must be an object');
  }

  const { id, dependencies, run, retry } = task as Record<string, unknown>;

  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty, non-whitespace string');
  }

  if (dependencies !== undefined) {
    if (!Array.isArray(dependencies) || !dependencies.every((dependency) => typeof dependency === 'string')) {
      throw new InvalidConfigError('dependencies', `Task ${JSON.stringify(id)} dependencies must be an array of strings`, id);
    }
  }

  if (typeof run !== 'function') {
    throw new InvalidConfigError('run', `Task ${JSON.stringify(id)} run must be a function`, id);
  }

  let maxRetries = 0;
  let delayMs = 0;

  if (retry !== undefined) {
    if (typeof retry !== 'object' || retry === null) {
      throw new InvalidConfigError('retry', `Task ${JSON.stringify(id)} retry must be an object`, id);
    }

    const policy = retry as Record<string, unknown>;

    if (!Number.isInteger(policy.maxRetries) || (policy.maxRetries as number) < 0) {
      throw new InvalidConfigError('retry.maxRetries', `Task ${JSON.stringify(id)} retry.maxRetries must be a finite integer >= 0`, id);
    }

    if (policy.delayMs !== undefined) {
      if (typeof policy.delayMs !== 'number' || !Number.isFinite(policy.delayMs) || policy.delayMs < 0) {
        throw new InvalidConfigError('retry.delayMs', `Task ${JSON.stringify(id)} retry.delayMs must be a finite number >= 0`, id);
      }

      delayMs = policy.delayMs;
    }

    maxRetries = policy.maxRetries as number;
  }

  return {
    id,
    dependencies: [...new Set((dependencies as readonly string[] | undefined) ?? [])],
    maxRetries,
    delayMs,
    run: run as TaskFunction,
  };
}

/**
 * Iterative DFS along task -> dependency edges. Roots and dependencies are visited in
 * lexicographic order; the first back edge yields the stack segment from the revisited
 * node to the current node, closed with the revisited node.
 */
function findCycle(tasks: ReadonlyMap<string, NormalizedTask>): string[] | undefined {
  const sortedDependencies = new Map<string, string[]>();

  for (const task of tasks.values()) {
    sortedDependencies.set(task.id, [...task.dependencies].sort(compareIds));
  }

  const finished = new Set<string>();
  const onStack = new Map<string, number>();
  const stack: { id: string; next: number }[] = [];

  for (const root of [...tasks.keys()].sort(compareIds)) {
    if (finished.has(root)) {
      continue;
    }

    stack.push({ id: root, next: 0 });
    onStack.set(root, 0);

    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;
      const dependencies = sortedDependencies.get(frame.id)!;

      if (frame.next === dependencies.length) {
        stack.pop();
        onStack.delete(frame.id);
        finished.add(frame.id);
        continue;
      }

      const dependency = dependencies[frame.next]!;
      frame.next += 1;

      const backIndex = onStack.get(dependency);

      if (backIndex !== undefined) {
        return [...stack.slice(backIndex).map((entry) => entry.id), dependency];
      }

      if (!finished.has(dependency)) {
        onStack.set(dependency, stack.length);
        stack.push({ id: dependency, next: 0 });
      }
    }
  }

  return undefined;
}

export function compileGraph(config: SchedulerConfig): CompiledGraph {
  if (!Array.isArray(config.tasks)) {
    throw new InvalidConfigError('tasks', 'tasks must be an array');
  }

  const concurrency = config.concurrency === undefined ? Infinity : config.concurrency;

  if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
    throw new InvalidConfigError('concurrency', 'concurrency must be Infinity or an integer >= 1');
  }

  const failureMode: FailureMode = config.failureMode === undefined ? 'fail-fast' : config.failureMode;

  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigError('failureMode', "failureMode must be 'fail-fast' or 'continue-on-error'");
  }

  const normalized = new Map<string, NormalizedTask>();

  for (const definition of config.tasks as readonly unknown[]) {
    const task = validateTask(definition);

    if (normalized.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    normalized.set(task.id, task);
  }

  for (const task of normalized.values()) {
    for (const dependency of task.dependencies) {
      if (!normalized.has(dependency)) {
        throw new UnknownDependencyError(task.id, dependency);
      }
    }
  }

  const cycle = findCycle(normalized);

  if (cycle !== undefined) {
    throw new CycleError(cycle);
  }

  const dependents = new Map<string, string[]>();
  const remaining = new Map<string, number>();

  for (const task of normalized.values()) {
    dependents.set(task.id, []);
    remaining.set(task.id, task.dependencies.length);
  }

  for (const task of normalized.values()) {
    for (const dependency of task.dependencies) {
      dependents.get(dependency)!.push(task.id);
    }
  }

  for (const list of dependents.values()) {
    list.sort(compareIds);
  }

  const ready = [...normalized.keys()].filter((id) => remaining.get(id) === 0).sort(compareIds);
  const order: string[] = [];

  while (ready.length > 0) {
    const id = ready.shift()!;
    order.push(id);

    for (const dependent of dependents.get(id)!) {
      const count = remaining.get(dependent)! - 1;
      remaining.set(dependent, count);

      if (count === 0) {
        let low = 0;
        let high = ready.length;

        while (low < high) {
          const middle = (low + high) >>> 1;

          if (compareIds(ready[middle]!, dependent) < 0) {
            low = middle + 1;
          } else {
            high = middle;
          }
        }

        ready.splice(low, 0, dependent);
      }
    }
  }

  const tasks = new Map<string, CompiledTask>();

  for (const id of order) {
    const task = normalized.get(id)!;
    tasks.set(id, { ...task, dependents: dependents.get(id)! });
  }

  return { order, tasks, concurrency, failureMode };
}
