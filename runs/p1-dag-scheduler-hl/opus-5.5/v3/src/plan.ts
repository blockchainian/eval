import { DuplicateTaskError, InvalidConfigurationError, UnknownDependencyError } from './errors.ts';
import { sortTopologically } from './topology.ts';
import type { FailureMode, SchedulerOptions, TaskDefinition, TaskFunction } from './types.ts';

export interface PlannedTask {
  readonly id: string;
  /** Distinct direct dependency IDs. */
  readonly dependencies: readonly string[];
  /** Distinct direct dependent IDs. */
  readonly dependents: readonly string[];
  readonly maxRetries: number;
  readonly delayMs: number;
  readonly run: TaskFunction;
}

/** A validated task graph with its settings resolved to concrete values. */
export interface ExecutionPlan {
  /** Deterministic topological order of the task IDs. */
  readonly order: readonly string[];
  readonly tasks: ReadonlyMap<string, PlannedTask>;
  readonly concurrency: number;
  readonly failureMode: FailureMode;
}

const FAILURE_MODES: readonly FailureMode[] = ['fail-fast', 'continue-on-error'];

/**
 * Validates tasks and options and resolves them into an execution plan.
 * Throws a GraphValidationError subclass describing the first problem found.
 */
export function buildPlan(definitions: readonly TaskDefinition[], options: SchedulerOptions): ExecutionPlan {
  const concurrency = options.concurrency ?? Infinity;
  if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
    throw new InvalidConfigurationError(
      'concurrency',
      `Invalid concurrency ${String(concurrency)}: expected Infinity or an integer >= 1`,
    );
  }

  const failureMode = options.failureMode ?? 'fail-fast';
  if (!FAILURE_MODES.includes(failureMode)) {
    throw new InvalidConfigurationError(
      'failureMode',
      `Invalid failure mode ${String(failureMode)}: expected ${FAILURE_MODES.map((mode) => `"${mode}"`).join(' or ')}`,
    );
  }

  const dependencies = new Map<string, string[]>();
  for (const definition of definitions) {
    validateTask(definition);
    if (dependencies.has(definition.id)) {
      throw new DuplicateTaskError(definition.id);
    }
    dependencies.set(definition.id, [...new Set(definition.dependsOn ?? [])]);
  }

  for (const [id, deps] of dependencies) {
    for (const dep of deps) {
      if (!dependencies.has(dep)) {
        throw new UnknownDependencyError(id, dep);
      }
    }
  }

  const order = sortTopologically(dependencies);

  const dependents = new Map<string, string[]>(order.map((id) => [id, []]));
  for (const id of order) {
    for (const dep of dependencies.get(id)!) {
      dependents.get(dep)!.push(id);
    }
  }

  const tasks = new Map<string, PlannedTask>();
  for (const definition of definitions) {
    tasks.set(definition.id, {
      id: definition.id,
      dependencies: dependencies.get(definition.id)!,
      dependents: dependents.get(definition.id)!,
      maxRetries: definition.retry?.maxRetries ?? 0,
      delayMs: definition.retry?.delayMs ?? 0,
      run: definition.run,
    });
  }

  return { order, tasks, concurrency, failureMode };
}

function validateTask(definition: TaskDefinition): void {
  const { id, retry } = definition;
  if (typeof id !== 'string' || id.trim() === '') {
    throw new InvalidConfigurationError('id', `Invalid task ID ${JSON.stringify(id)}: expected a non-empty string`);
  }

  if (retry === undefined) {
    return;
  }

  if (!Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigurationError(
      'retry.maxRetries',
      `Invalid retry.maxRetries ${String(retry.maxRetries)} for task "${id}": expected an integer >= 0`,
      id,
    );
  }

  if (retry.delayMs !== undefined && !(Number.isFinite(retry.delayMs) && retry.delayMs >= 0)) {
    throw new InvalidConfigurationError(
      'retry.delayMs',
      `Invalid retry.delayMs ${String(retry.delayMs)} for task "${id}": expected a finite number >= 0`,
      id,
    );
  }
}
