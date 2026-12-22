import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import { MinHeap, compareLexicographically } from './min-heap.ts';
import type {
  FailureMode,
  NormalizedRetryPolicy,
  NormalizedTask,
  RetryPolicy,
  SchedulerOptions,
  TaskDefinition,
  ValidatedTaskGraph,
} from './types.ts';

const VALID_FAILURE_MODES: ReadonlySet<string> = new Set([
  'fail-fast',
  'continue-on-error',
]);

function validateConcurrency(concurrency: unknown): number {
  if (concurrency === undefined) {
    return Infinity;
  }

  if (
    typeof concurrency !== 'number' ||
    (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1))
  ) {
    throw new InvalidConfigError(
      'concurrency',
      'Must be Infinity or a positive integer >= 1.',
    );
  }

  return concurrency;
}

function validateFailureMode(failureMode: unknown): FailureMode {
  if (failureMode === undefined) {
    return 'fail-fast';
  }

  if (typeof failureMode !== 'string' || !VALID_FAILURE_MODES.has(failureMode)) {
    throw new InvalidConfigError(
      'failureMode',
      'Must be "fail-fast" or "continue-on-error".',
    );
  }

  return failureMode as FailureMode;
}

function validateRetryPolicy(taskId: string, retry: RetryPolicy | undefined): NormalizedRetryPolicy {
  if (retry === undefined) {
    return { maxRetries: 0, delayMs: 0 };
  }

  if (typeof retry !== 'object' || retry === null) {
    throw new InvalidConfigError(
      'retry',
      `Task "${taskId}" retry policy must be an object.`,
    );
  }

  const { maxRetries, delayMs } = retry;
  if (typeof maxRetries !== 'number' || !Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidConfigError(
      'retry.maxRetries',
      `Task "${taskId}" maxRetries must be a finite integer >= 0.`,
    );
  }

  if (delayMs !== undefined) {
    if (typeof delayMs !== 'number' || !Number.isFinite(delayMs) || delayMs < 0) {
      throw new InvalidConfigError(
        'retry.delayMs',
        `Task "${taskId}" delayMs must be a finite number >= 0.`,
      );
    }
  }

  return {
    maxRetries,
    delayMs: delayMs ?? 0,
  };
}

function findCycleIterative(
  tasksById: ReadonlyMap<string, NormalizedTask>,
): string[] {
  const sortedIds = [...tasksById.keys()].sort(compareLexicographically);
  const visitState = new Map<string, 0 | 1 | 2>();
  for (const id of sortedIds) {
    visitState.set(id, 0);
  }

  interface Frame {
    readonly nodeId: string;
    edgeIndex: number;
  }

  for (const startId of sortedIds) {
    if (visitState.get(startId) !== 0) {
      continue;
    }

    const stack: Frame[] = [{ nodeId: startId, edgeIndex: 0 }];
    const path: string[] = [startId];
    const pathIndex = new Map<string, number>([[startId, 0]]);
    visitState.set(startId, 1);

    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;
      const task = tasksById.get(frame.nodeId)!;
      const deps = task.dependencies;

      if (frame.edgeIndex < deps.length) {
        const depId = deps[frame.edgeIndex]!;
        frame.edgeIndex += 1;

        const depState = visitState.get(depId);
        if (depState === 1) {
          const cycleStart = pathIndex.get(depId)!;
          return [...path.slice(cycleStart), depId];
        }

        if (depState === 0) {
          visitState.set(depId, 1);
          pathIndex.set(depId, path.length);
          path.push(depId);
          stack.push({ nodeId: depId, edgeIndex: 0 });
        }
      } else {
        visitState.set(frame.nodeId, 2);
        pathIndex.delete(frame.nodeId);
        path.pop();
        stack.pop();
      }
    }
  }

  return [];
}

export function buildValidatedTaskGraph(
  tasks: readonly TaskDefinition[],
  options?: SchedulerOptions,
): ValidatedTaskGraph {
  const concurrency = validateConcurrency(options?.concurrency);
  const failureMode = validateFailureMode(options?.failureMode);

  if (!Array.isArray(tasks)) {
    throw new InvalidConfigError('tasks', 'Must be an array of task definitions.');
  }

  const tasksById = new Map<string, NormalizedTask>();

  for (let i = 0; i < tasks.length; i += 1) {
    const task = tasks[i];
    if (typeof task !== 'object' || task === null) {
      throw new InvalidConfigError('tasks', `Task at index ${i} must be an object.`);
    }

    if (typeof task.id !== 'string' || task.id.trim().length === 0) {
      throw new InvalidConfigError(
        'task.id',
        `Task at index ${i} must have a non-empty, non-whitespace string ID.`,
      );
    }

    if (tasksById.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    if (typeof task.run !== 'function') {
      throw new InvalidConfigError(
        'task.run',
        `Task "${task.id}" must provide a run function.`,
      );
    }

    if (task.dependencies !== undefined && !Array.isArray(task.dependencies)) {
      throw new InvalidConfigError(
        'task.dependencies',
        `Task "${task.id}" dependencies must be an array of task IDs.`,
      );
    }

    const retry = validateRetryPolicy(task.id, task.retry);

    const uniqueDependencies = new Set<string>();
    if (task.dependencies !== undefined) {
      for (const depId of task.dependencies) {
        if (typeof depId !== 'string') {
          throw new InvalidConfigError(
            'task.dependencies',
            `Task "${task.id}" contains a non-string dependency ID.`,
          );
        }
        uniqueDependencies.add(depId);
      }
    }

    const sortedDeps = [...uniqueDependencies].sort(compareLexicographically);

    tasksById.set(task.id, {
      id: task.id,
      dependencies: Object.freeze(sortedDeps),
      retry,
      run: task.run,
    });
  }

  // Validate dependencies exist and build reverse adjacency + in-degrees
  const dependentsById = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const id of tasksById.keys()) {
    dependentsById.set(id, []);
    inDegree.set(id, 0);
  }

  for (const task of tasksById.values()) {
    for (const depId of task.dependencies) {
      if (!tasksById.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
      dependentsById.get(depId)!.push(task.id);
    }
    inDegree.set(task.id, task.dependencies.length);
  }

  // Deterministic topological sort via Kahn's algorithm with min-heap tie-breaking
  const readyHeap = new MinHeap<string>(compareLexicographically);
  for (const [id, degree] of inDegree) {
    if (degree === 0) {
      readyHeap.push(id);
    }
  }

  const topologicalOrder: string[] = [];
  while (readyHeap.size > 0) {
    const currentId = readyHeap.pop()!;
    topologicalOrder.push(currentId);

    const dependents = dependentsById.get(currentId)!;
    for (const dependentId of dependents) {
      const nextDegree = inDegree.get(dependentId)! - 1;
      inDegree.set(dependentId, nextDegree);
      if (nextDegree === 0) {
        readyHeap.push(dependentId);
      }
    }
  }

  if (topologicalOrder.length < tasksById.size) {
    const cycle = findCycleIterative(tasksById);
    throw new CycleDetectedError(cycle);
  }

  const frozenDependents = new Map<string, readonly string[]>();
  for (const [id, deps] of dependentsById) {
    frozenDependents.set(id, Object.freeze(deps));
  }

  return {
    tasksById,
    dependentsById: frozenDependents,
    topologicalOrder: Object.freeze(topologicalOrder),
    concurrency,
    failureMode,
  };
}

export function validateTaskGraph(
  tasks: readonly TaskDefinition[],
  options?: SchedulerOptions,
): void {
  buildValidatedTaskGraph(tasks, options);
}

export function getTopologicalOrder(tasks: readonly TaskDefinition[]): string[] {
  const graph = buildValidatedTaskGraph(tasks);
  return [...graph.topologicalOrder];
}
