import {
  CycleDetectedError,
  DuplicateTaskError,
  InvalidConfigError,
  UnknownDependencyError,
} from './errors.ts';
import type { TaskDefinition } from './types.ts';

export function validateGraph(tasks: readonly TaskDefinition[]): void {
  const tasksById = new Map<string, TaskDefinition>();

  for (const task of tasks) {
    validateTaskConfig(task, tasksById);
    tasksById.set(task.id, task);
  }

  for (const { id, deps } of tasks) {
    for (const dependencyId of deps ?? []) {
      if (!tasksById.has(dependencyId)) {
        throw new UnknownDependencyError(id, dependencyId);
      }
    }
  }

  validateAcyclic(tasksById);
}

export function topologicalSort(tasks: readonly TaskDefinition[]): string[] {
  validateGraph(tasks);

  const graph = buildDependencyState(tasks);
  const ready = new ReadyTasks();
  const order: string[] = [];

  for (const [id, node] of graph) {
    if (node.remaining === 0) ready.push(id);
  }

  while (ready.size > 0) {
    const id = ready.pop()!;
    order.push(id);

    for (const dependentId of graph.get(id)!.dependents) {
      const dependent = graph.get(dependentId)!;
      dependent.remaining -= 1;
      if (dependent.remaining === 0) ready.push(dependentId);
    }
  }

  return order;
}

export function validateTaskConfig(
  { id, retry }: TaskDefinition,
  registered: ReadonlyMap<string, TaskDefinition>,
): void {
  if (typeof id !== 'string' || id.trim().length === 0) {
    throw new InvalidConfigError('id', 'Task ID must be a non-empty string');
  }

  if (registered.has(id)) throw new DuplicateTaskError(id);
  if (retry === undefined) return;

  if (retry == null || !Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
    throw new InvalidConfigError('retry', 'maxRetries must be a non-negative integer');
  }

  const { delayMs } = retry;
  if (delayMs !== undefined && (!Number.isFinite(delayMs) || delayMs < 0)) {
    throw new InvalidConfigError('retry', 'delayMs must be a finite non-negative number');
  }
}

function validateAcyclic(tasks: ReadonlyMap<string, TaskDefinition>): void {
  const visited = new Set<string>();

  for (const id of tasks.keys()) {
    if (visited.has(id)) continue;

    const path = [{ id, nextDependency: 0 }];
    const onPath = new Map([[id, 0]]);

    while (path.length > 0) {
      const frame = path[path.length - 1];
      const deps = tasks.get(frame.id)!.deps ?? [];

      if (frame.nextDependency === deps.length) {
        visited.add(frame.id);
        onPath.delete(frame.id);
        path.pop();
        continue;
      }

      const dependencyId = deps[frame.nextDependency++];
      const cycleStart = onPath.get(dependencyId);

      if (cycleStart !== undefined) {
        const cycle = path.slice(cycleStart).map((entry) => entry.id);
        throw new CycleDetectedError([...cycle, dependencyId]);
      }

      if (!visited.has(dependencyId)) {
        onPath.set(dependencyId, path.length);
        path.push({ id: dependencyId, nextDependency: 0 });
      }
    }
  }
}

interface DependencyState {
  remaining: number;
  readonly dependents: string[];
}

export function buildDependencyState(
  tasks: Iterable<TaskDefinition>,
): Map<string, DependencyState> {
  const taskList = [...tasks];
  const graph = new Map<string, DependencyState>();

  for (const { id, deps } of taskList) {
    graph.set(id, { remaining: deps?.length ?? 0, dependents: [] });
  }

  for (const { id, deps } of taskList) {
    for (const dependencyId of deps ?? []) {
      graph.get(dependencyId)!.dependents.push(id);
    }
  }

  return graph;
}

export class ReadyTasks {
  private readonly ids: string[] = [];

  get size(): number {
    return this.ids.length;
  }

  push(id: string): void {
    let index = this.ids.length;
    this.ids.push(id);

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.ids[parent] <= id) break;
      this.ids[index] = this.ids[parent];
      index = parent;
    }

    this.ids[index] = id;
  }

  pop(): string | undefined {
    const first = this.ids[0];
    const last = this.ids.pop();
    if (last === undefined || this.ids.length === 0) return first;

    let index = 0;
    let child = 1;
    while (child < this.ids.length) {
      const right = child + 1;
      if (right < this.ids.length && this.ids[right] < this.ids[child]) child = right;
      if (last <= this.ids[child]) break;
      this.ids[index] = this.ids[child];
      index = child;
      child = index * 2 + 1;
    }

    this.ids[index] = last;
    return first;
  }
}
