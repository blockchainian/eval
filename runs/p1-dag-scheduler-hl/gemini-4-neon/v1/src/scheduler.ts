import { buildValidatedGraph } from './graph.ts';
import { executeGraph } from './runner.ts';
import type {
  ExecutionSummary,
  RunOptions,
  SchedulerOptions,
  TaskDefinition,
  TaskLifecycleEvent,
  TaskLifecycleListener,
  Unsubscribe,
} from './types.ts';

function cloneTaskDefinition(task: TaskDefinition): TaskDefinition {
  return {
    id: task.id,
    dependencies:
      task.dependencies !== undefined ? [...task.dependencies] : undefined,
    retry:
      task.retry !== undefined && typeof task.retry === 'object' && task.retry !== null
        ? { ...task.retry }
        : task.retry,
    run: task.run,
  };
}

export class DagScheduler {
  readonly #tasks: readonly TaskDefinition[];
  readonly #options: SchedulerOptions;
  readonly #listeners = new Set<TaskLifecycleListener>();

  constructor(
    tasks: readonly TaskDefinition[],
    options: SchedulerOptions = {}
  ) {
    this.#tasks = tasks.map(cloneTaskDefinition);
    this.#options = { ...options };
  }

  validate(): void {
    buildValidatedGraph(this.#tasks, this.#options);
  }

  getTopologicalOrder(): string[] {
    const graph = buildValidatedGraph(this.#tasks, this.#options);
    return [...graph.topologicalOrder];
  }

  subscribe(listener: TaskLifecycleListener): Unsubscribe {
    this.#listeners.add(listener);
    let active = true;

    return () => {
      if (!active) {
        return;
      }

      active = false;
      this.#listeners.delete(listener);
    };
  }

  async run(options?: RunOptions): Promise<ExecutionSummary> {
    const graph = buildValidatedGraph(this.#tasks, this.#options);
    const emit = (event: TaskLifecycleEvent): void => {
      for (const listener of [...this.#listeners]) {
        listener(event);
      }
    };

    return executeGraph(graph, emit, [this.#options.signal, options?.signal]);
  }
}
