import {
  DuplicateTaskIdError,
  InvalidTaskConfigError,
  TaskDependencyCycleError,
  UnknownTaskDependencyError,
} from './errors.ts';
import type {
  NormalizedTaskNode,
  NormalizedTaskRetryPolicy,
  TaskDefinition,
  TaskRetryPolicy,
  ValidatedTaskGraph,
} from './types.ts';

const DEFAULT_TASK_RETRY_POLICY: NormalizedTaskRetryPolicy = Object.freeze({
  maxRetries: 0,
  delayMs: 0,
});

const EMPTY_TASK_IDS: readonly string[] = Object.freeze([]);

export class TaskIdMinHeap {
  private readonly taskIds: string[] = [];

  get size(): number {
    return this.taskIds.length;
  }

  push(taskId: string): void {
    this.taskIds.push(taskId);
    this.siftUp(this.taskIds.length - 1);
  }

  pop(): string | undefined {
    if (this.taskIds.length === 0) {
      return undefined;
    }

    const smallestTaskId = this.taskIds[0];
    const lastTaskId = this.taskIds.pop();

    if (this.taskIds.length > 0 && lastTaskId !== undefined) {
      this.taskIds[0] = lastTaskId;
      this.siftDown(0);
    }

    return smallestTaskId;
  }

  private siftUp(startIndex: number): void {
    let currentIndex = startIndex;

    while (currentIndex > 0) {
      const parentIndex = Math.floor((currentIndex - 1) / 2);
      const currentTaskId = this.taskIds[currentIndex];
      const parentTaskId = this.taskIds[parentIndex];

      if (
        currentTaskId === undefined ||
        parentTaskId === undefined ||
        !(currentTaskId < parentTaskId)
      ) {
        break;
      }

      this.taskIds[currentIndex] = parentTaskId;
      this.taskIds[parentIndex] = currentTaskId;
      currentIndex = parentIndex;
    }
  }

  private siftDown(startIndex: number): void {
    let currentIndex = startIndex;
    const heapSize = this.taskIds.length;

    while (true) {
      const leftChildIndex = currentIndex * 2 + 1;
      const rightChildIndex = leftChildIndex + 1;
      let smallestIndex = currentIndex;

      if (leftChildIndex < heapSize) {
        const leftTaskId = this.taskIds[leftChildIndex];
        const smallestTaskId = this.taskIds[smallestIndex];
        if (
          leftTaskId !== undefined &&
          smallestTaskId !== undefined &&
          leftTaskId < smallestTaskId
        ) {
          smallestIndex = leftChildIndex;
        }
      }

      if (rightChildIndex < heapSize) {
        const rightTaskId = this.taskIds[rightChildIndex];
        const smallestTaskId = this.taskIds[smallestIndex];
        if (
          rightTaskId !== undefined &&
          smallestTaskId !== undefined &&
          rightTaskId < smallestTaskId
        ) {
          smallestIndex = rightChildIndex;
        }
      }

      if (smallestIndex === currentIndex) {
        break;
      }

      const currentTaskId = this.taskIds[currentIndex];
      const smallestTaskId = this.taskIds[smallestIndex];
      if (currentTaskId === undefined || smallestTaskId === undefined) {
        break;
      }

      this.taskIds[currentIndex] = smallestTaskId;
      this.taskIds[smallestIndex] = currentTaskId;
      currentIndex = smallestIndex;
    }
  }
}

export function buildTaskGraph(tasks: readonly TaskDefinition[]): ValidatedTaskGraph {
  const taskNodesById = new Map<string, NormalizedTaskNode>();

  // Validate each task definition and reject duplicates before resolving edges.
  for (const taskDefinition of tasks) {
    const normalizedTaskNode = normalizeTaskDefinition(taskDefinition);
    if (taskNodesById.has(normalizedTaskNode.id)) {
      throw new DuplicateTaskIdError(normalizedTaskNode.id);
    }
    taskNodesById.set(normalizedTaskNode.id, normalizedTaskNode);
  }

  // Build adjacency lists and in-degree counts while verifying dependency existence.
  const mutableDependentsByTaskId = new Map<string, string[]>();
  const inDegreeByTaskId = new Map<string, number>();

  for (const taskId of taskNodesById.keys()) {
    mutableDependentsByTaskId.set(taskId, []);
    inDegreeByTaskId.set(taskId, 0);
  }

  for (const taskNode of taskNodesById.values()) {
    for (const dependencyId of taskNode.dependencyIds) {
      if (!taskNodesById.has(dependencyId)) {
        throw new UnknownTaskDependencyError(taskNode.id, dependencyId);
      }

      const dependentTaskIds = mutableDependentsByTaskId.get(dependencyId);
      if (dependentTaskIds !== undefined) {
        dependentTaskIds.push(taskNode.id);
      }
    }

    inDegreeByTaskId.set(taskNode.id, taskNode.dependencyIds.length);
  }

  const dependentsByTaskId = new Map<string, readonly string[]>();
  for (const [taskId, dependentTaskIds] of mutableDependentsByTaskId) {
    dependentsByTaskId.set(taskId, Object.freeze(dependentTaskIds));
  }

  // Compute deterministic topological order via Kahn's algorithm with a min-heap.
  const readyTaskHeap = new TaskIdMinHeap();
  for (const [taskId, inDegree] of inDegreeByTaskId) {
    if (inDegree === 0) {
      readyTaskHeap.push(taskId);
    }
  }

  const topologicalOrder: string[] = [];
  while (readyTaskHeap.size > 0) {
    const currentTaskId = readyTaskHeap.pop();
    if (currentTaskId === undefined) {
      break;
    }

    topologicalOrder.push(currentTaskId);

    const dependentTaskIds = dependentsByTaskId.get(currentTaskId);
    if (dependentTaskIds !== undefined) {
      for (const dependentTaskId of dependentTaskIds) {
        const nextInDegree = (inDegreeByTaskId.get(dependentTaskId) ?? 0) - 1;
        inDegreeByTaskId.set(dependentTaskId, nextInDegree);
        if (nextInDegree === 0) {
          readyTaskHeap.push(dependentTaskId);
        }
      }
    }
  }

  if (topologicalOrder.length < taskNodesById.size) {
    const cycleTaskIds = findDependencyCycle(taskNodesById, inDegreeByTaskId);
    throw new TaskDependencyCycleError(cycleTaskIds);
  }

  return Object.freeze({
    taskNodesById,
    dependentsByTaskId,
    topologicalOrder: Object.freeze(topologicalOrder),
  });
}

export const validateTaskGraph = buildTaskGraph;

export function computeTopologicalOrder(tasks: readonly TaskDefinition[]): readonly string[] {
  return buildTaskGraph(tasks).topologicalOrder;
}

interface CycleSearchFrame {
  readonly taskId: string;
  readonly sortedDependencyIds: readonly string[];
  nextDependencyIndex: number;
}

function normalizeTaskDefinition(taskDefinition: TaskDefinition): NormalizedTaskNode {
  if (typeof taskDefinition.id !== 'string' || taskDefinition.id.trim().length === 0) {
    throw new InvalidTaskConfigError(
      'taskId',
      'Task ID must be a non-empty, non-whitespace string',
    );
  }

  if (typeof taskDefinition.run !== 'function') {
    throw new InvalidTaskConfigError(
      'task.run',
      `Task "${taskDefinition.id}" must provide a run function`,
    );
  }

  const retryPolicy = normalizeTaskRetryPolicy(taskDefinition.retryPolicy);
  const dependencyIds = deduplicateDependencyIds(taskDefinition.dependencies);

  return Object.freeze({
    id: taskDefinition.id,
    dependencyIds,
    retryPolicy,
    run: taskDefinition.run,
  });
}

function normalizeTaskRetryPolicy(
  retryPolicy: TaskRetryPolicy | undefined,
): NormalizedTaskRetryPolicy {
  if (retryPolicy === undefined) {
    return DEFAULT_TASK_RETRY_POLICY;
  }

  if (retryPolicy === null || typeof retryPolicy !== 'object') {
    throw new InvalidTaskConfigError('retryPolicy', 'retryPolicy must be an object');
  }

  const { maxRetries, delayMs } = retryPolicy;

  if (typeof maxRetries !== 'number' || !Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InvalidTaskConfigError(
      'retryPolicy.maxRetries',
      'maxRetries must be a finite integer >= 0',
    );
  }

  const normalizedDelayMs = delayMs ?? 0;
  if (
    typeof normalizedDelayMs !== 'number' ||
    !Number.isFinite(normalizedDelayMs) ||
    normalizedDelayMs < 0
  ) {
    throw new InvalidTaskConfigError(
      'retryPolicy.delayMs',
      'delayMs must be a finite number >= 0',
    );
  }

  return Object.freeze({
    maxRetries,
    delayMs: normalizedDelayMs,
  });
}

function deduplicateDependencyIds(
  dependencyIds: readonly string[] | undefined,
): readonly string[] {
  if (dependencyIds === undefined || dependencyIds.length === 0) {
    return EMPTY_TASK_IDS;
  }

  const uniqueDependencyIds = new Set<string>();
  for (const dependencyId of dependencyIds) {
    uniqueDependencyIds.add(dependencyId);
  }

  return Object.freeze(Array.from(uniqueDependencyIds));
}

function findDependencyCycle(
  taskNodesById: ReadonlyMap<string, NormalizedTaskNode>,
  inDegreeByTaskId: ReadonlyMap<string, number>,
): readonly string[] {
  const remainingTaskIds: string[] = [];
  const remainingTaskIdSet = new Set<string>();

  for (const [taskId, inDegree] of inDegreeByTaskId) {
    if (inDegree > 0) {
      remainingTaskIds.push(taskId);
      remainingTaskIdSet.add(taskId);
    }
  }

  remainingTaskIds.sort(compareTaskIds);

  // 1 = currently on the active DFS path, 2 = fully explored with no cycle found.
  const visitStateByTaskId = new Map<string, 1 | 2>();
  const activePathTaskIds: string[] = [];
  const activePathIndexByTaskId = new Map<string, number>();
  const searchStack: CycleSearchFrame[] = [];

  for (const startTaskId of remainingTaskIds) {
    if (visitStateByTaskId.has(startTaskId)) {
      continue;
    }

    visitStateByTaskId.set(startTaskId, 1);
    activePathIndexByTaskId.set(startTaskId, activePathTaskIds.length);
    activePathTaskIds.push(startTaskId);
    searchStack.push({
      taskId: startTaskId,
      sortedDependencyIds: getSortedDependencyIds(taskNodesById, startTaskId),
      nextDependencyIndex: 0,
    });

    while (searchStack.length > 0) {
      const currentFrame = searchStack[searchStack.length - 1];
      if (currentFrame === undefined) {
        break;
      }

      if (currentFrame.nextDependencyIndex >= currentFrame.sortedDependencyIds.length) {
        searchStack.pop();
        activePathTaskIds.pop();
        activePathIndexByTaskId.delete(currentFrame.taskId);
        visitStateByTaskId.set(currentFrame.taskId, 2);
        continue;
      }

      const dependencyId = currentFrame.sortedDependencyIds[currentFrame.nextDependencyIndex];
      currentFrame.nextDependencyIndex += 1;

      if (dependencyId === undefined || !remainingTaskIdSet.has(dependencyId)) {
        continue;
      }

      const dependencyVisitState = visitStateByTaskId.get(dependencyId);
      if (dependencyVisitState === 1) {
        const cycleStartIndex = activePathIndexByTaskId.get(dependencyId);
        if (cycleStartIndex !== undefined) {
          return [...activePathTaskIds.slice(cycleStartIndex), dependencyId];
        }
      }

      if (dependencyVisitState === undefined) {
        visitStateByTaskId.set(dependencyId, 1);
        activePathIndexByTaskId.set(dependencyId, activePathTaskIds.length);
        activePathTaskIds.push(dependencyId);
        searchStack.push({
          taskId: dependencyId,
          sortedDependencyIds: getSortedDependencyIds(taskNodesById, dependencyId),
          nextDependencyIndex: 0,
        });
      }
    }
  }

  return remainingTaskIds;
}

function getSortedDependencyIds(
  taskNodesById: ReadonlyMap<string, NormalizedTaskNode>,
  taskId: string,
): readonly string[] {
  const taskNode = taskNodesById.get(taskId);
  if (taskNode === undefined || taskNode.dependencyIds.length === 0) {
    return EMPTY_TASK_IDS;
  }

  return [...taskNode.dependencyIds].sort(compareTaskIds);
}

function compareTaskIds(leftTaskId: string, rightTaskId: string): number {
  if (leftTaskId < rightTaskId) {
    return -1;
  }
  if (leftTaskId > rightTaskId) {
    return 1;
  }
  return 0;
}
