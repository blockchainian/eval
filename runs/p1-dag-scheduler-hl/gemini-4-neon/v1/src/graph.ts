import {
  CyclicDependencyError,
  DuplicateTaskIdError,
  InvalidConfigurationError,
  UnknownDependencyError,
} from './errors.ts';
import { LexicographicalMinHeap, compareTaskIds } from './priority-queue.ts';
import type {
  FailureMode,
  NormalizedRetryPolicy,
  RetryPolicy,
  SchedulerOptions,
  TaskDefinition,
  ValidatedSchedulerOptions,
  ValidatedTaskGraph,
  ValidatedTaskNode,
} from './types.ts';

interface PendingTaskRecord {
  readonly id: string;
  readonly dependencies: readonly string[];
  readonly retry: NormalizedRetryPolicy;
  readonly run: TaskDefinition['run'];
}

interface CycleSearchFrame {
  readonly taskId: string;
  nextDependencyIndex: number;
}

const VISIT_UNVISITED = 0;
const VISIT_ACTIVE = 1;
const VISIT_DONE = 2;

export function validateSchedulerOptions(
  options?: SchedulerOptions
): ValidatedSchedulerOptions {
  if (options !== undefined && (typeof options !== 'object' || options === null)) {
    throw new InvalidConfigurationError(
      'options',
      'Scheduler options must be an object when provided'
    );
  }

  const concurrency = options?.concurrency ?? Infinity;

  if (
    typeof concurrency !== 'number' ||
    (concurrency !== Infinity &&
      (!Number.isInteger(concurrency) || concurrency < 1))
  ) {
    throw new InvalidConfigurationError(
      'concurrency',
      'Concurrency must be Infinity or a positive integer >= 1'
    );
  }

  const failureMode: FailureMode = options?.failureMode ?? 'fail-fast';

  if (failureMode !== 'fail-fast' && failureMode !== 'continue-on-error') {
    throw new InvalidConfigurationError(
      'failureMode',
      'Failure mode must be "fail-fast" or "continue-on-error"'
    );
  }

  const signal = options?.signal;

  if (signal !== undefined) {
    return {
      concurrency,
      failureMode,
      signal,
    };
  }

  return {
    concurrency,
    failureMode,
  };
}

export function validateTaskGraph(
  tasks: readonly TaskDefinition[],
  options?: SchedulerOptions
): ValidatedTaskGraph {
  const validatedOptions = validateSchedulerOptions(options);

  if (!Array.isArray(tasks)) {
    throw new InvalidConfigurationError(
      'tasks',
      'Tasks must be provided as an array'
    );
  }

  const pendingRecords = new Map<string, PendingTaskRecord>();

  for (const task of tasks) {
    if (typeof task !== 'object' || task === null) {
      throw new InvalidConfigurationError(
        'task',
        'Each task definition must be a non-null object'
      );
    }

    if (typeof task.id !== 'string' || task.id.trim().length === 0) {
      throw new InvalidConfigurationError(
        'task.id',
        'Task ID must be a non-empty, non-whitespace string'
      );
    }

    if (pendingRecords.has(task.id)) {
      throw new DuplicateTaskIdError(task.id);
    }

    if (typeof task.run !== 'function') {
      throw new InvalidConfigurationError(
        'task.run',
        `Task "${task.id}" must provide a run function`,
        task.id
      );
    }

    const normalizedRetry = normalizeRetryPolicy(task.retry, task.id);
    const normalizedDependencies = normalizeDependencies(
      task.dependencies,
      task.id
    );

    pendingRecords.set(task.id, {
      id: task.id,
      dependencies: normalizedDependencies,
      retry: normalizedRetry,
      run: task.run,
    });
  }

  // Verify every declared dependency refers to a defined task and build adjacency lists.
  const dependentsByTaskId = new Map<string, string[]>();
  const remainingInDegree = new Map<string, number>();

  for (const taskId of pendingRecords.keys()) {
    dependentsByTaskId.set(taskId, []);
  }

  for (const record of pendingRecords.values()) {
    for (const dependencyId of record.dependencies) {
      const dependents = dependentsByTaskId.get(dependencyId);

      if (dependents === undefined) {
        throw new UnknownDependencyError(record.id, dependencyId);
      }

      dependents.push(record.id);
    }

    remainingInDegree.set(record.id, record.dependencies.length);
  }

  const nodes = new Map<string, ValidatedTaskNode>();

  for (const record of pendingRecords.values()) {
    const dependents = dependentsByTaskId.get(record.id) ?? [];

    nodes.set(record.id, {
      id: record.id,
      dependencies: Object.freeze([...record.dependencies]),
      dependents: Object.freeze([...dependents]),
      retry: record.retry,
      run: record.run,
    });
  }

  // Compute deterministic topological order using Kahn's algorithm with lexicographical tie-breaking.
  const readyHeap = new LexicographicalMinHeap();

  for (const [taskId, inDegree] of remainingInDegree.entries()) {
    if (inDegree === 0) {
      readyHeap.push(taskId);
    }
  }

  const topologicalOrder: string[] = [];

  while (readyHeap.size > 0) {
    const currentTaskId = readyHeap.pop();

    if (currentTaskId === undefined) {
      break;
    }

    topologicalOrder.push(currentTaskId);

    const currentNode = nodes.get(currentTaskId);

    if (currentNode === undefined) {
      continue;
    }

    for (const dependentId of currentNode.dependents) {
      const nextInDegree = (remainingInDegree.get(dependentId) ?? 0) - 1;
      remainingInDegree.set(dependentId, nextInDegree);

      if (nextInDegree === 0) {
        readyHeap.push(dependentId);
      }
    }
  }

  if (topologicalOrder.length < nodes.size) {
    const remainingTaskIds: string[] = [];

    for (const [taskId, inDegree] of remainingInDegree.entries()) {
      if (inDegree > 0) {
        remainingTaskIds.push(taskId);
      }
    }

    remainingTaskIds.sort(compareTaskIds);
    const cycle = findDependencyCycle(nodes, remainingTaskIds);
    throw new CyclicDependencyError(cycle);
  }

  return {
    nodes,
    topologicalOrder: Object.freeze(topologicalOrder),
    options: validatedOptions,
  };
}

export function computeTopologicalOrder(
  tasks: readonly TaskDefinition[]
): string[] {
  const graph = validateTaskGraph(tasks);
  return [...graph.topologicalOrder];
}

function normalizeRetryPolicy(
  retry: RetryPolicy | undefined,
  taskId: string
): NormalizedRetryPolicy {
  if (retry === undefined) {
    return Object.freeze({
      maxRetries: 0,
      delayMs: 0,
    });
  }

  if (typeof retry !== 'object' || retry === null) {
    throw new InvalidConfigurationError(
      'retry',
      `Task "${taskId}" retry policy must be a non-null object`,
      taskId
    );
  }

  const { maxRetries } = retry;

  if (
    typeof maxRetries !== 'number' ||
    !Number.isInteger(maxRetries) ||
    maxRetries < 0
  ) {
    throw new InvalidConfigurationError(
      'retry.maxRetries',
      `Task "${taskId}" retry.maxRetries must be a finite integer >= 0`,
      taskId
    );
  }

  const delayMs = retry.delayMs ?? 0;

  if (
    typeof delayMs !== 'number' ||
    !Number.isFinite(delayMs) ||
    delayMs < 0
  ) {
    throw new InvalidConfigurationError(
      'retry.delayMs',
      `Task "${taskId}" retry.delayMs must be a finite number >= 0`,
      taskId
    );
  }

  return Object.freeze({
    maxRetries,
    delayMs,
  });
}

function normalizeDependencies(
  dependencies: readonly string[] | undefined,
  taskId: string
): readonly string[] {
  if (dependencies === undefined) {
    return [];
  }

  if (!Array.isArray(dependencies)) {
    throw new InvalidConfigurationError(
      'task.dependencies',
      `Task "${taskId}" dependencies must be an array of task IDs`,
      taskId
    );
  }

  const seenDependencies = new Set<string>();
  const deduplicated: string[] = [];

  for (const dependencyId of dependencies) {
    if (typeof dependencyId !== 'string') {
      throw new InvalidConfigurationError(
        'task.dependencies',
        `Task "${taskId}" dependencies must contain only string task IDs`,
        taskId
      );
    }

    if (!seenDependencies.has(dependencyId)) {
      seenDependencies.add(dependencyId);
      deduplicated.push(dependencyId);
    }
  }

  return deduplicated;
}

function findDependencyCycle(
  nodes: ReadonlyMap<string, ValidatedTaskNode>,
  candidateTaskIds: readonly string[]
): string[] {
  const visitState = new Map<string, number>();
  const activePath: string[] = [];
  const activePathIndex = new Map<string, number>();
  const stack: CycleSearchFrame[] = [];

  for (const startTaskId of candidateTaskIds) {
    if ((visitState.get(startTaskId) ?? VISIT_UNVISITED) !== VISIT_UNVISITED) {
      continue;
    }

    visitState.set(startTaskId, VISIT_ACTIVE);
    activePathIndex.set(startTaskId, activePath.length);
    activePath.push(startTaskId);
    stack.push({ taskId: startTaskId, nextDependencyIndex: 0 });

    while (stack.length > 0) {
      const topFrame = stack[stack.length - 1];

      if (topFrame === undefined) {
        break;
      }

      const currentNode = nodes.get(topFrame.taskId);

      if (
        currentNode !== undefined &&
        topFrame.nextDependencyIndex < currentNode.dependencies.length
      ) {
        const dependencyId =
          currentNode.dependencies[topFrame.nextDependencyIndex];
        topFrame.nextDependencyIndex += 1;

        if (dependencyId === undefined) {
          continue;
        }

        const dependencyState = visitState.get(dependencyId) ?? VISIT_UNVISITED;

        if (dependencyState === VISIT_ACTIVE) {
          const cycleStartIndex = activePathIndex.get(dependencyId) ?? 0;
          return [...activePath.slice(cycleStartIndex), dependencyId];
        }

        if (dependencyState === VISIT_UNVISITED) {
          visitState.set(dependencyId, VISIT_ACTIVE);
          activePathIndex.set(dependencyId, activePath.length);
          activePath.push(dependencyId);
          stack.push({ taskId: dependencyId, nextDependencyIndex: 0 });
        }
      } else {
        stack.pop();
        activePath.pop();
        activePathIndex.delete(topFrame.taskId);
        visitState.set(topFrame.taskId, VISIT_DONE);
      }
    }
  }

  return [];
}
