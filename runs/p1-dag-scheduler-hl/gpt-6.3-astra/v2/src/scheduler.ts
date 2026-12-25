import { prepareGraph } from './graph.ts';
import { runGraph } from './run.ts';
import type { RunOptions, RunSummary, SchedulerOptions, Task, TaskEvent } from './types.ts';

type Listener = (event: TaskEvent) => void;

export class Scheduler {
  readonly #tasks: readonly Task[];
  readonly #options: SchedulerOptions;
  readonly #listeners = new Map<TaskEvent['type'], Set<Listener>>();

  constructor(tasks: readonly Task[], options: SchedulerOptions = {}) {
    this.#tasks = tasks;
    this.#options = options;
  }

  validate(): void {
    prepareGraph(this.#tasks, this.#options);
  }

  topologicalOrder(): string[] {
    return prepareGraph(this.#tasks, this.#options).order;
  }

  on<T extends TaskEvent['type']>(
    type: T,
    listener: (event: Extract<TaskEvent, { type: T }>) => void,
  ): () => void {
    const listeners = this.#listeners.get(type) ?? new Set<Listener>();
    this.#listeners.set(type, listeners);

    // Each subscription owns its own entry, even for the same callback.
    const subscription: Listener = event => listener(event as Extract<TaskEvent, { type: T }>);
    listeners.add(subscription);
    return () => {
      listeners.delete(subscription);
    };
  }

  #emit(event: TaskEvent): void {
    const listeners = this.#listeners.get(event.type);
    if (!listeners) {
      return;
    }

    Object.freeze(event);
    for (const listener of [...listeners]) {
      try {
        const result: unknown = listener(event);
        if (result instanceof Promise) {
          void result.catch(() => {});
        }
      } catch {
        // Observer failures must not change task outcomes.
      }
    }
  }

  async run(options: RunOptions = {}): Promise<RunSummary> {
    const settings = { ...this.#options };
    const graph = prepareGraph(this.#tasks, settings);
    return runGraph(graph, settings, options.signal, event => this.#emit(event));
  }
}
