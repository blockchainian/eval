import { TaskQueue } from "./task-queue.ts";
import type { SchedulerOptions, Task } from "./types.ts";

type ValidationCode = "INVALID_CONFIG" | "DUPLICATE_TASK" | "UNKNOWN_DEPENDENCY" | "CYCLE";

export class ValidationError extends Error {
  readonly code: ValidationCode;
  readonly cycle?: string[];

  constructor(code: ValidationCode, message: string, cycle?: string[]) {
    super(message);
    this.name = "ValidationError";
    this.code = code;
    this.cycle = cycle;
  }
}

export interface TaskGraph {
  tasksById: Map<string, Task>;
  dependentsById: Map<string, string[]>;
  topologicalOrder: string[];
}

function validateSchedulerOptions(schedulerOptions: SchedulerOptions): void {
  const { concurrency = Infinity, failureMode = "fail-fast" } = schedulerOptions;
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new ValidationError("INVALID_CONFIG", "concurrency must be a positive integer or Infinity");
  }
  if (failureMode !== "fail-fast" && failureMode !== "continue-on-error") {
    throw new ValidationError("INVALID_CONFIG", "failureMode must be fail-fast or continue-on-error");
  }
}

function validateTask(task: Task): void {
  const { id, retry } = task;
  if (typeof id !== "string" || id.trim() === "") {
    throw new ValidationError("INVALID_CONFIG", "Task id must be a non-blank string");
  }
  if (typeof task.run !== "function") {
    throw new ValidationError("INVALID_CONFIG", `Task ${id} requires a run function`);
  }
  if (task.dependencies !== undefined && !Array.isArray(task.dependencies)) {
    throw new ValidationError("INVALID_CONFIG", `Task ${id} requires an array of dependencies`);
  }

  if (retry !== undefined) {
    if (!retry || !Number.isInteger(retry.maxRetries) || retry.maxRetries < 0) {
      throw new ValidationError("INVALID_CONFIG", `Invalid retry.maxRetries for task ${id}`);
    }
    const { delayMs = 0 } = retry;
    if (!Number.isFinite(delayMs) || delayMs < 0) {
      throw new ValidationError("INVALID_CONFIG", `Invalid retry.delayMs for task ${id}`);
    }
  }
}

function findDependencyCycle(
  tasksById: Map<string, Task>,
  remainingDependenciesById: Map<string, number>,
): string[] {
  // Each unsorted task still has an unsorted dependency. Follow those edges until one repeats.
  const path: string[] = [];
  const pathIndexById = new Map<string, number>();
  let id = remainingDependenciesById.keys().next().value!;
  while (!pathIndexById.has(id)) {
    pathIndexById.set(id, path.length);
    path.push(id);
    id = tasksById.get(id)!.dependencies!.find(dep => remainingDependenciesById.has(dep))!;
  }
  return path.slice(pathIndexById.get(id)).concat(id);
}

export function buildTaskGraph(tasks: readonly Task[], schedulerOptions: SchedulerOptions): TaskGraph {
  validateSchedulerOptions(schedulerOptions);
  const tasksById = new Map<string, Task>();
  const dependentsById = new Map<string, string[]>();
  for (const task of tasks) {
    validateTask(task);
    const { id, run, retry } = task;
    if (tasksById.has(id)) {
      throw new ValidationError("DUPLICATE_TASK", `Duplicate task id: ${id}`);
    }
    const dependencies = Array.from(new Set(task.dependencies));
    tasksById.set(id, { id, run, dependencies, retry: retry && { ...retry } });
    dependentsById.set(id, []);
  }

  for (const [id, task] of tasksById) {
    for (const dependencyId of task.dependencies!) {
      const dependents = dependentsById.get(dependencyId);
      if (!dependents) {
        throw new ValidationError("UNKNOWN_DEPENDENCY", `Task ${id} has unknown dependency ${dependencyId}`);
      }
      dependents.push(id);
    }
  }

  const topologicalOrder = sortTasksByDependency(tasksById, dependentsById);
  return { tasksById, dependentsById, topologicalOrder };
}

function sortTasksByDependency(
  tasksById: Map<string, Task>,
  dependentsById: Map<string, string[]>,
): string[] {
  const remainingDependenciesById = new Map<string, number>();
  const readyTasks = new TaskQueue();
  for (const [id, task] of tasksById) {
    const count = task.dependencies!.length;
    remainingDependenciesById.set(id, count);
    if (count === 0) {
      readyTasks.addTask(id);
    }
  }

  const topologicalOrder: string[] = [];
  let taskId = readyTasks.takeNextTask();
  while (taskId !== undefined) {
    topologicalOrder.push(taskId);
    remainingDependenciesById.delete(taskId);
    for (const id of dependentsById.get(taskId)!) {
      const count = remainingDependenciesById.get(id)! - 1;
      remainingDependenciesById.set(id, count);
      if (count === 0) {
        readyTasks.addTask(id);
      }
    }
    taskId = readyTasks.takeNextTask();
  }

  if (remainingDependenciesById.size > 0) {
    const cycle = findDependencyCycle(tasksById, remainingDependenciesById);
    throw new ValidationError("CYCLE", `Dependency cycle: ${cycle.join(" -> ")}`, cycle);
  }
  return topologicalOrder;
}
