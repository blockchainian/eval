import { ValidationError } from "./errors.ts";
import { ReadyQueue } from "./ready-queue.ts";
import type { SchedulerOptions, Task } from "./types.ts";

export interface TaskGraph {
  tasksById: Map<string, GraphTask>;
  dependentsById: Map<string, string[]>;
  order: string[];
}

type GraphTask = Task & { dependencies: readonly string[] };

export function buildTaskGraph(tasks: readonly Task[], options: SchedulerOptions): TaskGraph {
  validateOptions(options);
  const tasksById = new Map<string, GraphTask>();
  const dependentsById = new Map<string, string[]>();

  for (const { id, dependencies = [], retry, run } of tasks) {
    if (typeof id !== "string" || !id.trim()) {
      throw new ValidationError("INVALID_CONFIG", "Task id must be a non-empty string", { setting: "id" });
    }
    if (tasksById.has(id)) {
      throw new ValidationError("DUPLICATE_ID", `Duplicate task id: ${id}`, { taskId: id });
    }
    if (typeof run !== "function") {
      throw new ValidationError("INVALID_CONFIG", `Missing run function for task ${id}`, {
        setting: "run", taskId: id,
      });
    }
    if (!Array.isArray(dependencies)) {
      throw new ValidationError("INVALID_CONFIG", `Invalid dependencies for task ${id}`, {
        setting: "dependencies", taskId: id,
      });
    }

    const dependencyIds = [...new Set<string>(dependencies)];
    tasksById.set(id, { id, dependencies: dependencyIds, retry: validateRetry(id, retry), run });
    dependentsById.set(id, []);
  }

  for (const { id, dependencies } of tasksById.values()) {
    for (const dependencyId of dependencies) {
      const dependents = dependentsById.get(dependencyId);
      if (!dependents) {
        throw new ValidationError("UNKNOWN_DEPENDENCY", `Task ${id} has unknown dependency ${dependencyId}`, {
          taskId: id, dependencyId,
        });
      }
      dependents.push(id);
    }
  }

  const graph: TaskGraph = { tasksById, dependentsById, order: [] };
  const queue = createTaskQueue(graph);
  for (let id = queue.ready.take(); id !== undefined; id = queue.ready.take()) {
    graph.order.push(id);
    queue.releaseDependents(id);
  }

  if (queue.remainingCounts.size > 0) {
    const cycle = findCycle(tasksById, queue.remainingCounts);
    throw new ValidationError("CYCLE", `Dependency cycle: ${cycle.join(" -> ")}`, { cycle });
  }
  return graph;
}

export function createTaskQueue(graph: TaskGraph) {
  const ready = new ReadyQueue();
  const remainingCounts = new Map<string, number>();
  for (const { id, dependencies } of graph.tasksById.values()) {
    remainingCounts.set(id, dependencies.length);
    if (dependencies.length === 0) {
      ready.add(id);
    }
  }

  function releaseDependents(id: string): void {
    remainingCounts.delete(id);
    for (const dependentId of graph.dependentsById.get(id)!) {
      const count = remainingCounts.get(dependentId)! - 1;
      remainingCounts.set(dependentId, count);
      if (count === 0) {
        ready.add(dependentId);
      }
    }
  }

  return { ready, remainingCounts, releaseDependents };
}

function validateOptions({ concurrency = Infinity, failureMode = "fail-fast" }: SchedulerOptions) {
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new ValidationError("INVALID_CONFIG", "Invalid concurrency limit", { setting: "concurrency" });
  }
  if (failureMode !== "fail-fast" && failureMode !== "continue-on-error") {
    throw new ValidationError("INVALID_CONFIG", "Invalid failureMode", { setting: "failureMode" });
  }
}

function validateRetry(taskId: string, retry: Task["retry"]) {
  if (retry === undefined) {
    return;
  }

  const { maxRetries, delayMs = 0 } = retry ?? {};
  if (!Number.isInteger(maxRetries) || maxRetries < 0 || !Number.isFinite(delayMs) || delayMs < 0) {
    throw new ValidationError("INVALID_CONFIG", `Invalid retry policy for task ${taskId}`, {
      setting: "retry", taskId,
    });
  }
  return { maxRetries, delayMs };
}

function findCycle(tasksById: Map<string, GraphTask>, remainingCounts: Map<string, number>): string[] {
  // Every unsorted task has an unsorted dependency. Following one per task must revisit an id.
  const path: string[] = [];
  const indexById = new Map<string, number>();
  let id = remainingCounts.keys().next().value!;
  while (!indexById.has(id)) {
    indexById.set(id, path.length);
    path.push(id);
    const dependencies = tasksById.get(id)!.dependencies;
    id = dependencies.find(dependencyId => remainingCounts.has(dependencyId))!;
  }
  return path.slice(indexById.get(id)).concat(id);
}
