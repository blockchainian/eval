import { ConfigurationError, CycleError, DuplicateTaskError, UnknownDependencyError } from './errors.ts';
import { compareIds, insertSorted } from './ordering.ts';
import type { TaskDefinition } from './types.ts';

/**
 * Validates a task graph and returns its deterministic topological order: every dependency
 * precedes its dependents, and ties go to the lexicographically smallest task ID.
 *
 * @throws {ConfigurationError} for an empty/whitespace task ID or an invalid retry policy.
 * @throws {DuplicateTaskError} when two tasks share an ID.
 * @throws {UnknownDependencyError} when a task depends on a task that does not exist.
 * @throws {CycleError} when the dependencies form a cycle, including a self-dependency.
 */
export function topologicalOrder(tasks: readonly TaskDefinition[]): string[] {
  const dependencies = collectDependencies(tasks);

  const remaining = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const [id, deps] of dependencies) {
    remaining.set(id, deps.length);
    dependents.set(id, []);
  }
  for (const [id, deps] of dependencies) {
    for (const dep of deps) {
      dependents.get(dep)?.push(id);
    }
  }

  const ready = [...remaining].filter(([, count]) => count === 0).map(([id]) => id).sort(compareIds);
  const order: string[] = [];
  while (ready.length > 0) {
    const id = ready.shift() as string;
    order.push(id);
    remaining.delete(id);
    for (const dependent of dependents.get(id) ?? []) {
      const count = (remaining.get(dependent) ?? 0) - 1;
      remaining.set(dependent, count);
      if (count === 0) {
        insertSorted(ready, dependent);
      }
    }
  }

  if (remaining.size > 0) {
    throw new CycleError(findCycle(new Set(remaining.keys()), dependencies));
  }
  return order;
}

/** Validates every task and returns each task's deduplicated dependencies, in declaration order. */
function collectDependencies(tasks: readonly TaskDefinition[]): Map<string, string[]> {
  const dependencies = new Map<string, string[]>();
  for (const task of tasks) {
    validateTask(task);
    if (dependencies.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }
    dependencies.set(task.id, [...new Set(task.dependsOn ?? [])]);
  }

  for (const [id, deps] of dependencies) {
    const unknown = deps.find((dep) => !dependencies.has(dep));
    if (unknown !== undefined) {
      throw new UnknownDependencyError(id, unknown);
    }
  }
  return dependencies;
}

function validateTask(task: TaskDefinition): void {
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new ConfigurationError('id', `task ID must be a non-empty string, got ${JSON.stringify(task.id)}`);
  }

  const { retry } = task;
  if (retry === undefined) {
    return;
  }
  if (typeof retry !== 'object' || retry === null) {
    throw new ConfigurationError('retry', `task "${task.id}" retry policy must be an object`, task.id);
  }
  if (!Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new ConfigurationError(
      'retry',
      `task "${task.id}" maxRetries must be a finite integer >= 0, got ${String(retry.maxRetries)}`,
      task.id,
    );
  }
  if (retry.delayMs !== undefined && !(Number.isFinite(retry.delayMs) && retry.delayMs >= 0)) {
    throw new ConfigurationError(
      'retry',
      `task "${task.id}" delayMs must be a finite number >= 0, got ${String(retry.delayMs)}`,
      task.id,
    );
  }
}

/**
 * Every task left over by Kahn's algorithm has an unsatisfied dependency that is also left over,
 * so following the smallest such dependency from any of them must revisit a task. The cycle is
 * rotated to start at its smallest ID.
 */
function findCycle(leftover: ReadonlySet<string>, dependencies: ReadonlyMap<string, string[]>): string[] {
  const path: string[] = [];
  const positions = new Map<string, number>();
  let current = [...leftover].sort(compareIds)[0] as string;
  while (!positions.has(current)) {
    positions.set(current, path.length);
    path.push(current);
    const next = (dependencies.get(current) ?? []).filter((dep) => leftover.has(dep)).sort(compareIds)[0];
    current = next as string;
  }

  const cycle = path.slice(positions.get(current));
  const start = cycle.indexOf([...cycle].sort(compareIds)[0] as string);
  const rotated = [...cycle.slice(start), ...cycle.slice(0, start)];
  return [...rotated, rotated[0] as string];
}
