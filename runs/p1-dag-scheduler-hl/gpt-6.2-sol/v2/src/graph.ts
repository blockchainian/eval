import { ReadyTasks } from "./ready.ts";
import type { FailureMode, SchedulerOptions, TaskDefinition } from "./types.ts";

type ValidationCode = "invalid-configuration" | "duplicate-task" | "unknown-dependency" | "cycle";

export class GraphValidationError extends Error {
  override readonly name = "GraphValidationError";
  readonly code: ValidationCode;
  readonly cycle?: readonly string[];

  constructor(code: ValidationCode, message: string, cycle?: readonly string[]) {
    super(message);
    this.code = code;
    if (cycle !== undefined) {
      this.cycle = cycle;
    }
  }
}

export interface Task extends Pick<TaskDefinition, "run"> {
  readonly dependencies: readonly string[];
  readonly dependents: string[];
  readonly maxRetries: number;
  readonly delayMs: number;
}

export interface Graph {
  readonly tasks: ReadonlyMap<string, Task>;
  readonly order: readonly string[];
  readonly concurrency: number;
  readonly failureMode: FailureMode;
}

export function validateGraph(definitions: readonly TaskDefinition[], options: SchedulerOptions = {}): Graph {
  const { concurrency = Infinity, failureMode = "fail-fast" } = options;

  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new GraphValidationError("invalid-configuration", "Invalid concurrency: expected a positive integer or Infinity");
  }

  if (failureMode !== "fail-fast" && failureMode !== "continue-on-error") {
    throw new GraphValidationError("invalid-configuration", "Invalid failureMode: expected fail-fast or continue-on-error");
  }

  const tasks = new Map<string, Task>();
  for (const definition of definitions) {
    const { id, dependencies, retry, run } = definition;

    if (typeof id !== "string" || id.trim() === "") {
      throw new GraphValidationError("invalid-configuration", "Invalid task ID: expected a non-empty string");
    }

    if (tasks.has(id)) {
      throw new GraphValidationError("duplicate-task", `Duplicate task ID ${JSON.stringify(id)}`);
    }

    if (retry !== undefined && (retry === null || typeof retry !== "object" ||
      !Number.isInteger(retry.maxRetries) || retry.maxRetries < 0)) {
      throw new GraphValidationError("invalid-configuration", `Invalid retry.maxRetries for task ${JSON.stringify(id)}`);
    }

    const delayMs = retry?.delayMs === undefined ? 0 : retry.delayMs;
    if (!Number.isFinite(delayMs) || delayMs < 0) {
      throw new GraphValidationError("invalid-configuration", `Invalid retry.delayMs for task ${JSON.stringify(id)}`);
    }

    if (typeof run !== "function") {
      throw new GraphValidationError("invalid-configuration", `Invalid task function for task ${JSON.stringify(id)}`);
    }

    tasks.set(id, {
      dependencies: [...new Set(dependencies)],
      dependents: [],
      maxRetries: retry?.maxRetries ?? 0,
      delayMs,
      run,
    });
  }

  for (const [id, task] of tasks) {
    for (const dependency of task.dependencies) {
      const parent = tasks.get(dependency);
      if (parent === undefined) {
        throw new GraphValidationError("unknown-dependency",
          `Task ${JSON.stringify(id)} depends on unknown task ${JSON.stringify(dependency)}`);
      }

      parent.dependents.push(id);
    }
  }

  return { tasks, order: orderTasks(tasks), concurrency, failureMode };
}

function orderTasks(tasks: ReadonlyMap<string, Task>): string[] {
  const ready = new ReadyTasks();
  const blocked = new Map<string, number>();

  for (const [id, task] of tasks) {
    if (task.dependencies.length === 0) {
      ready.add(id);
    } else {
      blocked.set(id, task.dependencies.length);
    }
  }

  const order: string[] = [];
  while (ready.size > 0) {
    const id = ready.take()!;
    order.push(id);

    for (const dependent of tasks.get(id)!.dependents) {
      const remaining = blocked.get(dependent)! - 1;
      if (remaining === 0) {
        blocked.delete(dependent);
        ready.add(dependent);
      } else {
        blocked.set(dependent, remaining);
      }
    }
  }

  if (blocked.size > 0) {
    const cycle = findCycle(tasks, blocked);
    throw new GraphValidationError("cycle", `Dependency cycle: ${cycle.map(id => JSON.stringify(id)).join(" -> ")}`, cycle);
  }

  return order;
}

function findCycle(tasks: ReadonlyMap<string, Task>, blocked: ReadonlyMap<string, number>): string[] {
  const path: string[] = [];
  const positions = new Map<string, number>();
  let id = [...blocked.keys()].sort()[0]!;

  while (!positions.has(id)) {
    positions.set(id, path.length);
    path.push(id);

    // Every task left by the topological sort has a dependency that is also blocked.
    let next: string | undefined;
    for (const dependency of tasks.get(id)!.dependencies) {
      if (blocked.has(dependency) && (next === undefined || dependency < next)) {
        next = dependency;
      }
    }

    id = next!;
  }

  return [...path.slice(positions.get(id)!), id];
}
