import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { RetryPolicy, TaskDefinition } from './types.ts';

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const depsByTaskId = new Map<string, readonly string[]>();

  for (const task of tasks) {
    validateTaskId(task.id);

    if (depsByTaskId.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    if (task.retry !== undefined) {
      validateRetryPolicy(task.retry);
    }

    depsByTaskId.set(task.id, task.deps ?? []);
  }

  for (const task of tasks) {
    const taskDeps = task.deps ?? [];

    for (const depId of taskDeps) {
      if (!depsByTaskId.has(depId)) {
        throw new UnknownDependencyError(task.id, depId);
      }
    }
  }

  detectCycle(tasks, depsByTaskId);
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const dependentsByTaskId = new Map<string, string[]>();
  const inDegreeByTaskId = new Map<string, number>();

  for (const task of tasks) {
    dependentsByTaskId.set(task.id, []);
    inDegreeByTaskId.set(task.id, 0);
  }

  for (const task of tasks) {
    const uniqueDepIds = new Set(task.deps ?? []);
    inDegreeByTaskId.set(task.id, uniqueDepIds.size);

    for (const depId of uniqueDepIds) {
      const dependents = dependentsByTaskId.get(depId);

      if (dependents !== undefined) {
        dependents.push(task.id);
      }
    }
  }

  const readyTaskIdHeap = new TaskIdMinHeap();

  for (const [taskId, inDegree] of inDegreeByTaskId) {
    if (inDegree === 0) {
      readyTaskIdHeap.push(taskId);
    }
  }

  const sortedTaskIds: string[] = [];

  while (readyTaskIdHeap.size > 0) {
    const taskId = readyTaskIdHeap.pop();

    if (taskId === undefined) {
      break;
    }

    sortedTaskIds.push(taskId);

    const dependents = dependentsByTaskId.get(taskId) ?? [];

    for (const dependentId of dependents) {
      const nextInDegree = (inDegreeByTaskId.get(dependentId) ?? 0) - 1;
      inDegreeByTaskId.set(dependentId, nextInDegree);

      if (nextInDegree === 0) {
        readyTaskIdHeap.push(dependentId);
      }
    }
  }

  return sortedTaskIds;
}

export function validateTaskId(taskId: string): void {
  if (typeof taskId !== 'string' || taskId.trim().length === 0) {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }
}

export function validateRetryPolicy(retry: RetryPolicy): void {
  if (!Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', 'maxRetries must be a finite integer >= 0');
  }

  if (
    retry.delayMs !== undefined &&
    (typeof retry.delayMs !== 'number' || !Number.isFinite(retry.delayMs) || retry.delayMs < 0)
  ) {
    throw new InvalidConfigError('retry', 'delayMs must be a finite number >= 0');
  }
}

export class TaskIdMinHeap {
  private readonly heapTaskIds: string[] = [];

  get size(): number {
    return this.heapTaskIds.length;
  }

  push(taskId: string): void {
    this.heapTaskIds.push(taskId);
    this.siftUp(this.heapTaskIds.length - 1);
  }

  pop(): string | undefined {
    const count = this.heapTaskIds.length;

    if (count === 0) {
      return undefined;
    }

    const minTaskId = this.heapTaskIds[0];
    const lastTaskId = this.heapTaskIds.pop();

    if (count > 1 && lastTaskId !== undefined) {
      this.heapTaskIds[0] = lastTaskId;
      this.siftDown(0);
    }

    return minTaskId;
  }

  private siftUp(startIndex: number): void {
    let idx = startIndex;

    while (idx > 0) {
      const parentIdx = (idx - 1) >> 1;
      const currentId = this.heapTaskIds[idx];
      const parentId = this.heapTaskIds[parentIdx];

      if (currentId === undefined || parentId === undefined) {
        break;
      }

      if (compareTaskIds(currentId, parentId) >= 0) {
        break;
      }

      this.heapTaskIds[idx] = parentId;
      this.heapTaskIds[parentIdx] = currentId;
      idx = parentIdx;
    }
  }

  private siftDown(startIndex: number): void {
    const count = this.heapTaskIds.length;
    let idx = startIndex;

    while (true) {
      const leftIdx = idx * 2 + 1;
      const rightIdx = leftIdx + 1;
      let smallestIdx = idx;

      const smallestId = this.heapTaskIds[smallestIdx];
      const leftId = leftIdx < count ? this.heapTaskIds[leftIdx] : undefined;

      if (
        leftId !== undefined &&
        smallestId !== undefined &&
        compareTaskIds(leftId, smallestId) < 0
      ) {
        smallestIdx = leftIdx;
      }

      const currentSmallestId = this.heapTaskIds[smallestIdx];
      const rightId = rightIdx < count ? this.heapTaskIds[rightIdx] : undefined;

      if (
        rightId !== undefined &&
        currentSmallestId !== undefined &&
        compareTaskIds(rightId, currentSmallestId) < 0
      ) {
        smallestIdx = rightIdx;
      }

      if (smallestIdx === idx) {
        break;
      }

      const currentId = this.heapTaskIds[idx];
      const swapId = this.heapTaskIds[smallestIdx];

      if (currentId === undefined || swapId === undefined) {
        break;
      }

      this.heapTaskIds[idx] = swapId;
      this.heapTaskIds[smallestIdx] = currentId;
      idx = smallestIdx;
    }
  }
}

const TASK_VISIT_STATE = {
  Unvisited: 0,
  Visiting: 1,
  Visited: 2,
} as const;

type TaskVisitState = (typeof TASK_VISIT_STATE)[keyof typeof TASK_VISIT_STATE];

interface DfsFrame {
  readonly taskId: string;
  readonly deps: readonly string[];
  nextDepIndex: number;
}

function detectCycle(
  tasks: readonly TaskDefinition[],
  depsByTaskId: ReadonlyMap<string, readonly string[]>,
): void {
  const visitStateByTaskId = new Map<string, TaskVisitState>();

  for (const task of tasks) {
    if (visitStateByTaskId.get(task.id) === TASK_VISIT_STATE.Visited) {
      continue;
    }

    const dfsStack: DfsFrame[] = [
      {
        taskId: task.id,
        deps: depsByTaskId.get(task.id) ?? [],
        nextDepIndex: 0,
      },
    ];
    const pathTaskIds: string[] = [task.id];
    const pathIndexByTaskId = new Map<string, number>([[task.id, 0]]);
    visitStateByTaskId.set(task.id, TASK_VISIT_STATE.Visiting);

    while (dfsStack.length > 0) {
      const frame = dfsStack[dfsStack.length - 1];

      if (frame === undefined) {
        break;
      }

      if (frame.nextDepIndex < frame.deps.length) {
        const depId = frame.deps[frame.nextDepIndex];
        frame.nextDepIndex += 1;

        if (depId === undefined) {
          continue;
        }

        const depState = visitStateByTaskId.get(depId) ?? TASK_VISIT_STATE.Unvisited;

        if (depState === TASK_VISIT_STATE.Visiting) {
          const cycleStartIndex = pathIndexByTaskId.get(depId) ?? 0;
          const cycle = [...pathTaskIds.slice(cycleStartIndex), depId];
          throw new CycleDetectedError(cycle);
        }

        if (depState === TASK_VISIT_STATE.Unvisited) {
          visitStateByTaskId.set(depId, TASK_VISIT_STATE.Visiting);
          pathIndexByTaskId.set(depId, pathTaskIds.length);
          pathTaskIds.push(depId);
          dfsStack.push({
            taskId: depId,
            deps: depsByTaskId.get(depId) ?? [],
            nextDepIndex: 0,
          });
        }
      } else {
        dfsStack.pop();
        pathTaskIds.pop();
        pathIndexByTaskId.delete(frame.taskId);
        visitStateByTaskId.set(frame.taskId, TASK_VISIT_STATE.Visited);
      }
    }
  }
}

function compareTaskIds(leftId: string, rightId: string): number {
  if (leftId < rightId) {
    return -1;
  }

  if (leftId > rightId) {
    return 1;
  }

  return 0;
}
