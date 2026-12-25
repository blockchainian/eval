import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from './errors.ts';
import { LexicographicalMinHeap } from './min-heap.ts';
import type {
  FailureMode,
  SchedulerOptions,
  TaskDefinition,
  ValidatedGraphSummary,
} from './types.ts';

export interface NormalizedTask {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly maxRetries: number;
  readonly retryDelayMs: number;
  readonly run: TaskDefinition['run'];
}

export interface NormalizedSchedulerOptions {
  readonly concurrency: number;
  readonly failureMode: FailureMode;
  readonly signal: AbortSignal | undefined;
}

export interface ValidatedTaskGraph {
  readonly tasksById: ReadonlyMap<string, NormalizedTask>;
  readonly dependentsByTaskId: ReadonlyMap<string, readonly string[]>;
  readonly topologicalOrder: readonly string[];
}

const VALID_FAILURE_MODES: ReadonlySet<string> = new Set([
  'fail-fast',
  'continue-on-error',
]);

export function normalizeSchedulerOptions(
  options: SchedulerOptions = {}
): NormalizedSchedulerOptions {
  const concurrency = options.concurrency ?? Infinity;
  const isValidConcurrency =
    concurrency === Infinity ||
    (typeof concurrency === 'number' && Number.isInteger(concurrency) && concurrency >= 1);

  if (!isValidConcurrency) {
    throw new InvalidConfigurationError(
      'concurrency',
      'must be Infinity or a positive integer >= 1'
    );
  }

  const failureMode = options.failureMode ?? 'fail-fast';

  if (typeof failureMode !== 'string' || !VALID_FAILURE_MODES.has(failureMode)) {
    throw new InvalidConfigurationError(
      'failureMode',
      'must be "fail-fast" or "continue-on-error"'
    );
  }

  return {
    concurrency,
    failureMode: failureMode as FailureMode,
    signal: options.signal,
  };
}

function normalizeTask(task: TaskDefinition): NormalizedTask {
  if (typeof task.id !== 'string' || task.id.trim().length === 0) {
    throw new InvalidConfigurationError('task.id', 'must be a non-empty, non-whitespace string');
  }

  if (typeof task.run !== 'function') {
    throw new InvalidConfigurationError('task.run', `task "${task.id}" must provide a run function`);
  }

  let maxRetries = 0;
  let retryDelayMs = 0;

  if (task.retry !== undefined) {
    if (typeof task.retry !== 'object' || task.retry === null || Array.isArray(task.retry)) {
      throw new InvalidConfigurationError(
        'retry',
        `task "${task.id}" retry policy must be an object`
      );
    }

    const configuredMaxRetries = task.retry.maxRetries;

    if (
      typeof configuredMaxRetries !== 'number' ||
      !Number.isInteger(configuredMaxRetries) ||
      configuredMaxRetries < 0
    ) {
      throw new InvalidConfigurationError(
        'retry.maxRetries',
        `task "${task.id}" maxRetries must be a finite integer >= 0`
      );
    }

    maxRetries = configuredMaxRetries;

    if (task.retry.delayMs !== undefined) {
      const configuredDelayMs = task.retry.delayMs;

      if (
        typeof configuredDelayMs !== 'number' ||
        !Number.isFinite(configuredDelayMs) ||
        configuredDelayMs < 0
      ) {
        throw new InvalidConfigurationError(
          'retry.delayMs',
          `task "${task.id}" delayMs must be a finite number >= 0`
        );
      }

      retryDelayMs = configuredDelayMs;
    }
  }

  const uniqueDependencies: string[] = [];
  const seenDependencies = new Set<string>();

  if (task.dependencies !== undefined) {
    if (!Array.isArray(task.dependencies)) {
      throw new InvalidConfigurationError(
        'task.dependencies',
        `task "${task.id}" dependencies must be an array`
      );
    }

    for (const dependencyId of task.dependencies) {
      if (typeof dependencyId !== 'string' || dependencyId.trim().length === 0) {
        throw new InvalidConfigurationError(
          'task.dependencies',
          `task "${task.id}" contains an empty or whitespace dependency identifier`
        );
      }

      if (!seenDependencies.has(dependencyId)) {
        seenDependencies.add(dependencyId);
        uniqueDependencies.push(dependencyId);
      }
    }
  }

  return {
    id: task.id,
    dependencies: Object.freeze(uniqueDependencies),
    maxRetries,
    retryDelayMs,
    run: task.run,
  };
}

function findCycle(tasksById: ReadonlyMap<string, NormalizedTask>): readonly string[] {
  const sortedTaskIds = [...tasksById.keys()].sort((left, right) =>
    left < right ? -1 : left > right ? 1 : 0
  );

  // 0 = unvisited, 1 = on active path, 2 = fully explored
  const visitState = new Map<string, number>();

  for (const startId of sortedTaskIds) {
    if (visitState.get(startId) !== undefined) {
      continue;
    }

    const path: string[] = [startId];
    const pathIndex = new Map<string, number>([[startId, 0]]);
    const stack: Array<{ readonly taskId: string; readonly neighbors: readonly string[]; nextIndex: number }> = [
      {
        taskId: startId,
        neighbors: [...tasksById.get(startId)!.dependencies].sort((left, right) =>
          left < right ? -1 : left > right ? 1 : 0
        ),
        nextIndex: 0,
      },
    ];
    visitState.set(startId, 1);

    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;

      if (frame.nextIndex >= frame.neighbors.length) {
        visitState.set(frame.taskId, 2);
        pathIndex.delete(frame.taskId);
        path.pop();
        stack.pop();
        continue;
      }

      const dependencyId = frame.neighbors[frame.nextIndex]!;
      frame.nextIndex += 1;

      const state = visitState.get(dependencyId);

      if (state === 1) {
        const cycleStartIndex = pathIndex.get(dependencyId)!;
        return [...path.slice(cycleStartIndex), dependencyId];
      }

      if (state === 2) {
        continue;
      }

      visitState.set(dependencyId, 1);
      pathIndex.set(dependencyId, path.length);
      path.push(dependencyId);
      stack.push({
        taskId: dependencyId,
        neighbors: [...tasksById.get(dependencyId)!.dependencies].sort((left, right) =>
          left < right ? -1 : left > right ? 1 : 0
        ),
        nextIndex: 0,
      });
    }
  }

  // Unreachable when called after Kahn's algorithm detects a cycle
  throw new Error('Cycle detection failed to locate a cycle');
}

export function buildValidatedTaskGraph(tasks: readonly TaskDefinition[]): ValidatedTaskGraph {
  const tasksById = new Map<string, NormalizedTask>();

  for (const task of tasks) {
    const normalized = normalizeTask(task);

    if (tasksById.has(normalized.id)) {
      throw new DuplicateTaskError(normalized.id);
    }

    tasksById.set(normalized.id, normalized);
  }

  // Validate dependencies and construct adjacency lists
  const dependentsMutable = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const taskId of tasksById.keys()) {
    dependentsMutable.set(taskId, []);
    inDegree.set(taskId, 0);
  }

  for (const task of tasksById.values()) {
    for (const dependencyId of task.dependencies) {
      if (!tasksById.has(dependencyId)) {
        throw new UnknownDependencyError(task.id, dependencyId);
      }

      dependentsMutable.get(dependencyId)!.push(task.id);
    }

    inDegree.set(task.id, task.dependencies.length);
  }

  // Compute deterministic topological order via Kahn's algorithm with min-heap tie-breaking
  const readyHeap = new LexicographicalMinHeap();

  for (const [taskId, degree] of inDegree) {
    if (degree === 0) {
      readyHeap.push(taskId);
    }
  }

  const topologicalOrder: string[] = [];

  while (readyHeap.size > 0) {
    const currentId = readyHeap.pop()!;
    topologicalOrder.push(currentId);

    for (const dependentId of dependentsMutable.get(currentId)!) {
      const nextDegree = inDegree.get(dependentId)! - 1;
      inDegree.set(dependentId, nextDegree);

      if (nextDegree === 0) {
        readyHeap.push(dependentId);
      }
    }
  }

  if (topologicalOrder.length < tasksById.size) {
    throw new CycleDetectedError(findCycle(tasksById));
  }

  const dependentsByTaskId = new Map<string, readonly string[]>();

  for (const [taskId, dependents] of dependentsMutable) {
    dependents.sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
    dependentsByTaskId.set(taskId, Object.freeze(dependents));
  }

  return {
    tasksById,
    dependentsByTaskId,
    topologicalOrder: Object.freeze(topologicalOrder),
  };
}

export function validateTaskGraph(
  tasks: readonly TaskDefinition[],
  options?: SchedulerOptions
): ValidatedGraphSummary {
  normalizeSchedulerOptions(options);
  const graph = buildValidatedTaskGraph(tasks);

  return {
    topologicalOrder: graph.topologicalOrder,
  };
}

export function getTopologicalOrder(tasks: readonly TaskDefinition[]): readonly string[] {
  return buildValidatedTaskGraph(tasks).topologicalOrder;
}
