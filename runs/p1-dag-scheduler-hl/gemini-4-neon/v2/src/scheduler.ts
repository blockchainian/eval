import { executeGraph } from './executor.ts';
import { buildValidatedGraph, validateRunOptions } from './graph.ts';
import type {
  ExecutionResult,
  LifecycleEvent,
  LifecycleListener,
  RunOptions,
  SchedulerOptions,
  TaskDefinition,
  Unsubscribe,
} from './types.ts';

function snapshotTaskDefinition(
  task: TaskDefinition<unknown>,
): TaskDefinition<unknown> {
  if (task === null || typeof task !== 'object') {
    return task;
  }

  const copy: TaskDefinition<unknown> = { ...task };

  if (Array.isArray(task.dependencies)) {
    copy.dependencies = [...task.dependencies];
  }

  if (task.retry !== null && typeof task.retry === 'object') {
    copy.retry = { ...task.retry };
  }

  return copy;
}

function snapshotTasks(
  tasks: readonly TaskDefinition<unknown>[],
): readonly TaskDefinition<unknown>[] {
  if (!Array.isArray(tasks)) {
    return tasks;
  }

  return tasks.map((task) => snapshotTaskDefinition(task));
}

function snapshotOptions(
  options?: SchedulerOptions,
): SchedulerOptions | undefined {
  if (options === undefined || options === null || typeof options !== 'object') {
    return options;
  }

  return { ...options };
}

export class DagScheduler {
  readonly #tasks: readonly TaskDefinition<unknown>[];
  readonly #options: SchedulerOptions | undefined;
  readonly #listeners = new Set<LifecycleListener>();

  constructor(
    tasks: readonly TaskDefinition<unknown>[],
    options?: SchedulerOptions,
  ) {
    this.#tasks = snapshotTasks(tasks);
    this.#options = snapshotOptions(options);
  }

  validate(): void {
    buildValidatedGraph(this.#tasks, this.#options);
  }

  getTopologicalOrder(): string[] {
    const graph = buildValidatedGraph(this.#tasks, this.#options);
    return [...graph.topologicalOrder];
  }

  subscribe(listener: LifecycleListener): Unsubscribe {
    this.#listeners.add(listener);
    let active = true;

    return (): void => {
      if (!active) {
        return;
      }

      active = false;
      this.#listeners.delete(listener);
    };
  }

  async run(runOptions?: RunOptions): Promise<ExecutionResult> {
    const graph = buildValidatedGraph(this.#tasks, this.#options);
    validateRunOptions(runOptions);

    return executeGraph(
      graph,
      (event) => {
        this.#emit(event);
      },
      runOptions,
    );
  }

  #emit(event: LifecycleEvent): void {
    const snapshot = [...this.#listeners];
    for (const listener of snapshot) {
      if (this.#listeners.has(listener)) {
        listener(event);
      }
    }
  }
}
